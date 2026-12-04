// Dedicated Page Script for /recover (Order Tracking & Support)
(function (global) {
  const core = global.AnotherTalesCore;
  const esc = core ? core.escapeHtml : (s) => String(s || '');

  const bankBox = document.getElementById('recover-bank-box');
  const tmBox = document.getElementById('recover-truemoney-box');
  const resultsEl = document.getElementById('recover-results');
  const recoverForm = document.getElementById('recover-form');

  document.querySelectorAll('input[name="recover-method"]').forEach((r) => {
    r.addEventListener('change', () => {
      const isBank = r.value === 'bank' && r.checked;
      bankBox?.classList.toggle('hidden', !isBank);
      tmBox?.classList.toggle('hidden', isBank);
    });
  });

  document.getElementById('recover-slip-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const wrap = document.getElementById('recover-slip-preview');
    const img = document.getElementById('recover-slip-img');
    if (!file || !wrap || !img) {
      wrap?.classList.add('hidden');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      img.src = ev.target.result;
      wrap.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });

  recoverForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = document.getElementById('recover-query')?.value.trim().toLowerCase() || '';
    const method = document.querySelector('input[name="recover-method"]:checked')?.value || 'bank';
    const giftUrl = document.getElementById('recover-gift-url')?.value.trim() || '';
    const slipFile = document.getElementById('recover-slip-file')?.files?.[0];

    const localOrders = JSON.parse(localStorage.getItem('another_tales_orders') || '[]');
    let matches = localOrders.filter(
      (o) => !q || String(o.orderId).toLowerCase().includes(q) || String(o.email).toLowerCase().includes(q)
    );

    const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxr6bFpI6S69h6b8F6M4g4NrsLt2yeupi0dcdnPtoOYwFZTeojxyr0yza6c_Ce4SAM2kw/exec';
    const sheetsUrl = localStorage.getItem('another_tales_sheets_url') || DEFAULT_GAS_URL;
    if (matches.length === 0 && sheetsUrl && sheetsUrl.startsWith('https://script.google.com/') && q) {
      try {
        const param = q.includes('@') ? `email=${encodeURIComponent(q)}` : `orderId=${encodeURIComponent(q)}`;
        const res = await fetch(`${sheetsUrl}?action=orders&${param}`).then((r) => r.json());
        if (res && res.ok && Array.isArray(res.orders)) matches = res.orders;
      } catch (_) {}
    }

    const slipImgSrc = document.getElementById('recover-slip-img')?.src || '';
    const hasSlip = Boolean(slipFile && slipImgSrc && !document.getElementById('recover-slip-preview')?.classList.contains('hidden'));
    if (hasSlip && matches.length > 0) {
      matches.forEach((m) => {
        m.slipDataUrl = slipImgSrc;
        m.slipFileName = slipFile.name;
        m.slipStatus = 'รอตรวจสลิป';
      });
      localStorage.setItem('another_tales_orders', JSON.stringify(localOrders));
    }

    let syncedSlip = false;
    if (sheetsUrl && sheetsUrl.startsWith('https://script.google.com/') && (hasSlip || giftUrl)) {
      try {
        const firstOrder = matches[0] || {};
        const slipRes = await fetch(sheetsUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'submitPaymentSlip',
            orderId: firstOrder.orderId || (q && q.startsWith('#') ? q.toUpperCase() : '-'),
            email: firstOrder.email || (q && q.includes('@') ? q : ''),
            paymentMethod: method,
            amount: Number(firstOrder.total) || 0,
            slipFileName: slipFile ? slipFile.name : '',
            giftUrl: method === 'truemoney' ? giftUrl : '',
            slipStatus: 'รอตรวจสลิป',
          }),
        }).then((r) => r.json());
        if (slipRes && slipRes.ok) syncedSlip = true;
      } catch (_) {}
    }

    const proof = method === 'truemoney'
      ? (giftUrl ? `แนบลิงก์ซอง TrueMoney แล้ว${syncedSlip ? ' (บันทึกลง PaymentSlips แล้ว)' : ''}` : 'ยังไม่ได้แนบลิงก์ซอง')
      : (slipFile ? `แนบสลิป "${slipFile.name}" แล้ว${syncedSlip ? ' (บันทึกลง PaymentSlips แล้ว)' : ' (ส่งเข้าแอดมินแล้ว)'}` : 'เช็คสถานะคำสั่งซื้อ');

    if (!resultsEl) return;
    if (matches.length === 0) {
      resultsEl.innerHTML = `<div class="order-history-card"><div class="muted">ไม่พบคำสั่งซื้อสำหรับ "${esc(q || 'ทั้งหมด')}" • สามารถสอบถามแอดมินทาง Discord ได้เลยครับ</div></div>`;
      return;
    }

    const stClass = (st) => {
      if (!st) return 'st-pending';
      if (st.includes('ส่งแล้ว') || st === 'สำเร็จ') return 'st-shipped';
      if (st.includes('กำลัง')) return 'st-processing';
      if (st.includes('ยกเลิก')) return 'st-out';
      return 'st-pending';
    };

    resultsEl.innerHTML = matches
      .map(
        (o) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${esc(o.orderId)} • <span class="status-pill ${stClass(o.status)}">${esc(o.status || 'รอดำเนินการ')}</span></span>
          <span>฿${(Number(o.total) || 0).toLocaleString('th-TH')}</span>
        </div>
        <div class="muted">${esc(o.slipStatus || proof)} ${o.trackingCode ? `• พัสดุ/ลิงก์: ${esc(o.trackingCode)}` : ''}</div>
      </div>`
      )
      .join('');
  });
})(window);
