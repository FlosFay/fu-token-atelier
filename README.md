# Prismatic Token Atelier (Foundry VTT v14)

ใส่ Frame และ Overlay ให้ Token โดยไม่เปลี่ยน artwork ต้นฉบับ

สถานะ: **M1 COMPLETE** — Build 0.1.1 (โค้ด `b96922d`) ผ่านการตรวจรับ

Build 0.1.2 (M2.0: test และแก้ audit T1) รอตรวจรับ ดู `docs/M2.0-REPORT.md`

Compatibility: Foundry VTT **V14** ทดสอบบน **14.364** (เป้าหมายใช้กับ Project FU 5.0.0-rc.2) ไม่รองรับ V13

## ความสามารถใน M1

- ปุ่มบน Token HUD เปิดหน้าต่าง Editor
- เลือก Frame และ Overlay (ภาพนิ่ง) อย่างละหนึ่ง พร้อมความทึบ
- ตั้งค่าแยกราย Token กรอบขยับ หมุน ซ่อน และย่อขยายตาม Token
- สิทธิ์: GM แก้ได้เสมอ ผู้เล่นแก้ได้เมื่อเป็นเจ้าของ Token และ GM เปิดสิทธิ์ให้ Token นั้น

## ติดตั้ง

วาง `module.json`, `scripts/`, `styles/`, `lang/` ไว้ใน `Data/modules/prismatic-token-atelier/` แล้วรีสตาร์ต Foundry (โฟลเดอร์ `tools/r04-probe` ใช้ id เดียวกัน ห้ามติดตั้งพร้อมกัน)

## ข้อจำกัดที่ทราบ

- สิทธิ์ราย Token บังคับเฉพาะในหน้าต่าง PTA เจ้าของ Token ยังเขียน flag เองนอก PTA ได้
- แสงของ ATL ไม่ทำงานในการทดสอบบน V14 (ไม่ทราบสาเหตุ) และยังไม่ยืนยันว่ารองรับ ATL บน V14
- ยังไม่ได้ทดสอบ KCTG Token Rings และยังไม่ได้ทดสอบโมดูลอื่นร่วมกับ build จริง
- ยังไม่มี Actor Preset ใน UI

รายละเอียด: `docs/M1-PLAN.md`, `docs/DECISIONS.md`

## สำหรับนักพัฒนา

Rule Engine, การรวมค่า Global/Preset และ profile บางส่วนมีเป็นตรรกะใน `scripts/` แต่**ยังไม่ได้ต่อกับ UI ใน Foundry**

รัน test: `npm test` (Node 20 ขึ้นไป)

| โฟลเดอร์ | หน้าที่ |
| --- | --- |
| scripts/storage | ตรวจข้อมูล, migration, กู้ข้อมูลเสีย (ของเสียเก็บใน quarantine ไม่ถูกทิ้ง) |
| scripts/core | รวมค่า Global → Actor Preset → Token และตัดสินสิทธิ์ |
| scripts/appearance | สร้าง/แก้/คัดลอก/ลบ/คืนค่า Appearance Profile และ fallback ภาพหาย |

| scripts/rules | เงื่อนไข, Hysteresis, Priority/Last Activated, Visual State และ diff สำหรับ Renderer |
| scripts/events | รูปแบบ event กลาง; HP ลดเฉย ๆ ไม่นับเป็น Damage |
| scripts/foundry | ส่วนที่ต่อกับ Foundry: layer, flag, Token HUD, Editor |
| styles, lang | สไตล์หน้าต่าง และข้อความ en/th |

หมายเหตุ: "Restore Default" ในโค้ดคือคืนค่าที่สืบทอดจาก Preset ส่วนใน Editor ใช้ "ล้างรูป" เพื่อเอา Frame/Overlay ออก

กติกาของ Engine

- ภาพคงค้าง (Base, Frame, Overlay, Aura) เปลี่ยนตามเงื่อนไขทุกครั้งที่มี event ใด ๆ และต้องมีเงื่อนไขอย่างน้อย 1 ข้อ
- Reaction ทำงานเฉพาะเมื่อ event ตรงกับ trigger; event แบบชั่วขณะ (เช่น DAMAGE_RECEIVED) ทำงานทุกครั้ง
- cooldown, ONCE มีผลกับ Reaction เท่านั้น
- สถานะ Hysteresis อยู่ใน memory: โหลดใหม่ตอน HP อยู่ในช่วงกันกระพริบ จะใช้เกณฑ์ขาเข้า
