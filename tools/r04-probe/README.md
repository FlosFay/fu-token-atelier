# R-04 probe (โลกทดสอบเท่านั้น)

stub ใช้ id เดียวกับโมดูลจริง เพื่อให้ flag scope `prismatic-token-atelier` ใช้งานได้ **ห้ามใช้ในโลกแคมเปญจริง และลบออกหลังทดสอบ**

1. คัดลอกโฟลเดอร์ `prismatic-token-atelier` ไปที่ `Data/modules/` ของ Foundry ทดสอบ แล้วเปิดใช้ในโลกทดสอบ
2. เปิด GM และ Player คนละ client แล้วเปิด console (F12) ทั้งคู่ ต้องเห็น `PTA-PROBE ready`
3. บน client ที่จะเขียน: เปิด Token HUD ของ Token แล้วรัน `await ptaProbe.write()` จากนั้น `await ptaProbe.read()` และ `await ptaProbe.unset()`
4. Token ที่ Player เปิด HUD ไม่ได้: ให้ GM เปิด HUD แล้วเอา `tokenUuid` จาก log ไปให้ Player รัน `await ptaProbe.write("Scene...Token...")`
5. ดูอีก client ว่ามีบรรทัด `PTA-PROBE received` ไหม แล้วส่ง log ทุกบรรทัดของทั้งสองฝั่ง

กรณีที่ต้องทดสอบ: GM, เจ้าของ linked token, เจ้าของ unlinked token, Observer, ไม่ใช่เจ้าของ

กรณี "GM ไม่ได้เปิดสิทธิ์ใน PTA" ทดสอบด้วย stub นี้ไม่ได้ เพราะเป็นนโยบายของโมดูล ไม่ใช่สิทธิ์ของ Foundry

ยังไม่เคยรันใน Foundry จริง `renderTokenHUD` และ `setFlag` ยืนยันจากรายงาน R-01/R-04 แล้ว ส่วน `updateToken`, `fromUuid`, `unsetFlag`, `actorLink`, `isOwner`, `game.user` ยังไม่มีผลยืนยันจาก research ถ้า error ให้ส่งข้อความกลับมา
