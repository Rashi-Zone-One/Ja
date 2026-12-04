# คู่มือเชื่อมต่อ Google Sheets + ระบบแอดมินปลอดภัย

## ขั้นตอนที่ 1: สร้าง Google Sheet และวางโค้ด
1. เปิด [Google Sheets](https://sheets.google.com) แล้วสร้างสเปรดชีตใหม่
2. ไปที่เมนู **Extensions (ส่วนขยาย) -> Apps Script**
3. นำโค้ดจากไฟล์ `Code.gs` ไปวางแทนที่โค้ดเดิมแล้วกด **Save**

## ขั้นตอนที่ 2: ตั้งรหัสผ่านแอดมินอย่างปลอดภัย (สำคัญมาก!)
> เพื่อป้องกันการถูกแฮ็ก รหัสผ่านแอดมินจะ **ไม่ถูกเขียนลงในไฟล์หน้าเว็บ** แต่จะถูกเข้ารหัสแบบ **Salted SHA-256** เก็บไว้ใน `ScriptProperties` ของ Google เท่านั้น

1. ในหน้า Apps Script ให้พิมพ์ฟังก์ชันชั่วคราวหรือแก้คำสั่งรัน 1 ครั้ง:
   ```javascript
   function initOnce() {
     Logger.log(setupAdminPassword('รหัสผ่านที่แข็งแรงของคุณ_เช่น_AT!2026#Admin'));
   }
   ```
2. เลือกฟังก์ชัน `initOnce` ด้านบนแล้วกด **Run** (กดอนุญาตสิทธิ์หากระบบถาม)
3. เมื่อรันเสร็จแล้ว **ลบฟังก์ชัน `initOnce` ทิ้งทันที** แล้วกด Save

## ขั้นตอนที่ 3: Deploy เป็น Web App
1. กด **Deploy -> New deployment -> Web app**
2. ตั้งค่า **Execute as:** `Me` และ **Who has access:** `Anyone`
3. คัดลอก Web App URL (`https://script.google.com/macros/s/.../exec`)
4. นำไปใส่ในหน้าเว็บ (`Sheets DB`) หรือหน้าแอดมิน (`admin.html`)

## ระบบป้องกันการโดนแฮ็กที่เปิดใช้งานแล้ว
- **Salted SHA-256 + Constant-Time Compare:** ไม่เก็บรหัสผ่านจริง แม้แต่ใน Sheet ก็ไม่เห็นรหัสผ่าน
- **HMAC-SHA256 Session Token (หมดอายุใน 2 ชม.):** ทุกคำสั่งแอดมินต้องยืนยันลายเซ็นดิจิทัลฝั่งเซิร์ฟเวอร์
- **Brute-Force Lockout:** ใส่รหัสผิดครบ 5 ครั้ง ระบบล็อกการเข้าสู่ระบบแอดมินทันที 15 นาที
- **Formula Injection & XSS Protection:** กรองอักขระอันตรายก่อนบันทึกลง Sheet และ Escape HTML ก่อนแสดงผล
- **AuditLogs:** บันทึกประวัติการล็อกอินและแก้ไขข้อมูลทุกครั้งลงแท็บ `AuditLogs`
