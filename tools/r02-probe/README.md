# R-02 probe (โลกทดสอบเท่านั้น)

แปะสี่เหลี่ยมสีชมพูบน Token ทุกตัว เพื่อดูว่าวาดและเก็บกวาดได้ครบ ไม่เขียนข้อมูลใด ๆ ลงโลก

คัดลอก `pta-r02-probe` ไป `Data/modules/` รีสตาร์ต เปิดโมดูล แล้วเปิด Console (F12)

1. เลือก Token หนึ่งตัว รัน `ptaR02.report()` (ก่อนวาด)
2. `ptaR02.on()` — ต้องเห็นสี่เหลี่ยมบน Token
3. ขยับ หมุน ซ่อน (hidden) Token แล้วดูว่าสี่เหลี่ยมตามไปไหม (v0.0.2: ต้องหมุนรอบกลาง Token และจางลงเมื่อซ่อน)
   - ถ้ามี client ผู้เล่น: เปิด `ptaR02.on()` ฝั่งผู้เล่นด้วย Token ที่ซ่อนต้องไม่เห็นสี่เหลี่ยม
4. `await ptaR02.redraw()`
5. ลบ Token หนึ่งตัว แล้ว `ptaR02.report()`
6. สลับไป Scene อื่นแล้วกลับมา แล้ว `ptaR02.report()`
7. `ptaR02.off()`

ผลที่คาดหวัง: `orphaned: 0`, `duplicated: 0`, หลัง `on` จำนวน `alive` เท่ากับ `tokens` และหลัง `off` เป็น `alive: 0`

ส่ง log `PTA-R02` ทั้งหมดและ error สีแดงกลับมา จากนั้นเปิดโมดูลอื่นทีละตัว (ATL, visage, tokenmagic, kctg-token-rings, token-layers) แล้วทำซ้ำ

`drawToken`, `destroyToken`, `draw()` มาจาก source 14.364 แล้ว ส่วน `canvas.tokens.placeables`, `refreshToken` ตอนหมุน/ซ่อน, `token.w/h`, `canvasReady`, `canvasTearDown` และการใช้ `PIXI.Sprite` ยังไม่ได้ยืนยัน
