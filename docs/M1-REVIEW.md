# M1 ตรวจรับ — Prismatic Token Atelier

- Build 0.1.1 (โค้ด commit `b96922d`), Foundry VTT 14.364, โลกทดสอบ, ทดสอบโดยเจ้าของโปรเจกต์ (GM + client ผู้เล่น)
- สถานะ: **ACCEPTED** — ตรวจผล implementation และเอกสารปิดงานแล้ว (2026-12-24) ข้อจำกัดด้านล่างยังคงอยู่

## ผลทดสอบใน Foundry: ผ่าน
| หัวข้อ | ผล |
|---|---|
| Frame/Overlay อยู่เหนือภาพ Token ไม่บังหลอด HP | ผ่านใน 0.1.1 (0.1.0 อยู่ใต้ภาพ แก้แล้ว) |
| ขยับ หมุน ซ่อน ย่อขยาย | ผ่าน |
| F5 / สลับ Scene / Token สองตัวเป็นอิสระ ไม่ซ้อนซ้ำ | ผ่าน |
| ล้างรูป, ลบ Token แล้ว Editor ปิด, ปุ่ม HUD มีปุ่มเดียว | ผ่าน |
| ปิดโมดูลแล้วภาพ Token เดิมไม่เปลี่ยน | ผ่าน |
| ซิงก์ GM → ผู้เล่น และผู้เล่น → GM | ผ่าน |
| ยังไม่ให้สิทธิ์ = ไม่มีปุ่ม, ให้สิทธิ์ = มีปุ่ม, ถอนสิทธิ์ขณะหน้าต่างเปิด = บันทึกไม่ได้ | ผ่าน |
| Observer | ผ่าน (Foundry ไม่ให้เปิด Token HUD อยู่แล้ว) |
| ผู้เล่นไม่เห็นกรอบของ Token ที่ซ่อน | ผ่าน |

Unit test ของตรรกะหลัก 34/34 ผ่าน (Node, ข้อมูลจำลอง)

## หลักฐาน API (R-01)
- มี source 14.364: `ApplicationV2`, `HandlebarsApplicationMixin`, `TokenHUD`, `FilePicker`, `PlaceableObject`
- ไม่มี source แต่พฤติกรรมผ่านการทดสอบข้างต้น: `PIXI.Assets.load`, `foundry.applications.api.ApplicationV2`, `token.w/h`, ลำดับชั้นผ่าน `token.effects/bars/tooltip/nameplate`
- ยังไม่ยืนยัน: `TokenDocument.lockRotation`, คลาส `.col.left` ใน HUD (มีทางสำรอง), ปุ่มเลือกไฟล์ (`FilePicker.implementation` namespace) ไม่ได้รายงานผลแยก

## ข้อจำกัดที่ยอมรับ / ยังไม่ครอบคลุม
- สิทธิ์ราย Token บังคับเฉพาะใน PTA: เจ้าของ Token ยังแก้ flag เองได้ (Option A)
- รองรับเฉพาะภาพนิ่ง, Frame และ Overlay อย่างละหนึ่ง, ความทึบค่าเดียว, ยังไม่มี Actor Preset ใน UI, ทดสอบเฉพาะที่รายงาน (ไม่รวม hex grid)
- ATL: probe ใช้ร่วมกันได้ แต่แสง ATL ไม่ขึ้น (ยังไม่ทราบสาเหตุ) ไม่อ้างว่ารองรับ ATL v14
- การทดสอบร่วมกับโมดูลอื่น (tokenmagic, visage, token-layers, ATL) ทำด้วย probe ยังไม่ได้ทำซ้ำกับ build จริง
- KCTG Token Rings ไม่ได้ทดสอบ
- ไม่มีการเปลี่ยน artwork และไม่แตะโค้ด Project FU
