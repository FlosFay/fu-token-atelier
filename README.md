# Prismatic Token Atelier (Foundry VTT v14) — M1 foundation

สถานะ: WP1–WP3 (logic ล้วน) ยังติดตั้งใน Foundry ไม่ได้ เพราะยังไม่มี module.json และส่วนที่ต่อกับ v14 (รอ research)

รัน test: `npm test` (Node 20 ขึ้นไป)

| โฟลเดอร์ | หน้าที่ |
| --- | --- |
| scripts/storage | ตรวจข้อมูล, migration, กู้ข้อมูลเสีย (ของเสียเก็บใน quarantine ไม่ถูกทิ้ง) |
| scripts/core | รวมค่า Global → Actor Preset → Token และตัดสินสิทธิ์ |
| scripts/appearance | สร้าง/แก้/คัดลอก/ลบ/คืนค่า Appearance Profile และ fallback ภาพหาย |

หมายเหตุ: "Restore Default" ในโค้ดตอนนี้คือคืนค่าที่สืบทอดจาก Preset ส่วนการคืน artwork ต้นฉบับบนแผนที่จะอยู่ใน Renderer (WP6)
