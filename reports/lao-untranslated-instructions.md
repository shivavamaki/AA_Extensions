# Patient instructions missing Lao translation

Source: `pharmacy_server/data/rx/medication-db.json`

Scope: Patient Instruction entries with an absent, empty, or whitespace-only `LO` field. Other instruction types are excluded.

- Missing instruction entries: **895**
- Medicines affected: **881**
- Marked `LO_status: missing`: **868**

Instruction numbers refer to the original, one-based position in each medicine’s `instructions` array. Source text is preserved; `—` indicates an empty field.

| No. | Medicine code | Medicine name | Instruction no. | Thai (TH) | English (EN) | LO status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 11001 | ยานอกบัญชี | 1 | รายการทั่วไป/ไม่ระบุตัวยา โปรดตรวจสอบคำสั่งก่อนใช้ | Unspecified item; verify the prescription before use. | missing |
| 2 | 42143502000016 | Hashi Kare Salt Refill 1.7 g (30'S) | 1 | ละลายเกลือตามฉลากในน้ำสะอาด ใช้ล้างจมูกเท่านั้น | Dissolve as labeled in clean water; use for nasal rinsing only. | missing |
| 3 | 42143502000047 | Hashi Kare Rinser&lt;(&gt;&amp;&lt;)&gt;Salt 1.7 g (15'S) | 1 | ละลายเกลือตามฉลากในน้ำสะอาด ใช้ล้างจมูกเท่านั้น | Dissolve as labeled in clean water; use for nasal rinsing only. | missing |
| 4 | 42161507000024 | Dianeal Twinbag PD2 1.5%Dex (2L) | 1 | ใช้โดยบุคลากรทางการแพทย์/ตามวิธีที่ได้รับการฝึกเท่านั้น | Use only by healthcare staff or exactly as professionally trained. | missing |
| 5 | 42181503000005 | Lubrigel 7.5 Gm | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน) | EXTERNAL USE ONLY | missing |
| 6 | 42271801000035 | Aqua Maris Protecto 20mL | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) | External Use Only | missing |
| 7 | 51000000000062 | Note to Pharmacist | 1 | รายการสำหรับงานภายใน ไม่ใช่ยาสำหรับผู้ป่วยใช้เอง | Internal-use item; not a medicine for patient self-use. | missing |
| 8 | 51000000000081 | Phosphate SOLUTION 2.29 mEq/1 mL | 1 | ใช้ตามคำสั่งแพทย์/เภสัชกร โปรดตรวจสอบความเข้มข้นและเส้นทางใช้ | Use only as directed; verify concentration and intended route. | missing |
| 9 | 51000000000136 | Phosphate SOLUTION(0.05 mmol/mL)(1000mL) | 1 | ใช้ตามคำสั่งแพทย์/เภสัชกร โปรดตรวจสอบความเข้มข้นและเส้นทางใช้ | Use only as directed; verify concentration and intended route. | missing |
| 10 | 51000000000142 | Phosphate SOLUTION (0.5 mmol/mL)(1000mL) | 1 | ใช้ตามคำสั่งแพทย์/เภสัชกร โปรดตรวจสอบความเข้มข้นและเส้นทางใช้ | Use only as directed; verify concentration and intended route. | missing |
| 11 | 51001020104003 | Alumed  Susp 10 Oz | 1 | เขย่าขวดก่อนใช้ แยกจากยารับประทานอื่นอย่างน้อย2ชม. | Shake well; separate from other oral medicines by at least 2 h. | missing |
| 12 | 51001020104004 | Antacid SUSP 240 mL | 1 | เขย่าขวดก่อนใช้ แยกจากยารับประทานอื่นอย่างน้อย2ชม. | Shake well; separate from other oral medicines by at least 2 h. | missing |
| 13 | 51001020106001 | Colpermin Capsule | 1 | แก้ปวดท้อง | Antispasmodic | missing |
| 14 | 51001020106012 | Kremil-S TABLET | 1 | บรรเทาอาการกรดไหลย้อน ปวดแสบท้อง | antireflux and antacids | missing |
| 15 | 51001020108003 | Carminative Mixture 240 mL | 1 | (เขย่าขวดก่อนทานยา) ยาขับลม | (Shake Well Befotre Use) Anti-Flatulant | missing |
| 16 | 51001020124002 | Magesto-F Tab | 1 | (รับประทานเวลาท้องอืด-แน่นท้อง) | (For digestion-gastric pain) | missing |
| 17 | 51001020203001 | Dexilant Delayed Release CAPSULE (30 mg)(ยานอกบัญชี) | 1 | กลืนทั้งแคปซูล ห้ามบด/เคี้ยว รับประทานพร้อมหรือไม่พร้อมอาหารได้ | Swallow capsule whole; do not crush or chew. May take with or without food. | missing |
| 18 | 51001020203002 | Dexilant Delayed Release CAPSULE (60 mg)(ยานอกบัญชี) | 1 | กลืนทั้งแคปซูล ห้ามบด/เคี้ยว รับประทานพร้อมหรือไม่พร้อมอาหารได้ | Swallow capsule whole; do not crush or chew. May take with or without food. | missing |
| 19 | 51001020224005 | Gaviscon Dual Action Susp (150 Ml) | 1 | ใช้หลังอาหารและก่อนนอนตามขนาดที่แพทย์หรือฉลากกำหนด | Use after meals and at bedtime as directed. | missing |
| 20 | 51001020224008 | Gaviscon DUAL Action**ซอง**(10 mL) | 1 | ใช้หลังอาหารและก่อนนอนตามขนาดที่แพทย์หรือฉลากกำหนด | Use after meals and at bedtime as directed. | missing |
| 21 | 51001020224013 | Gaviscon Advance Peppermint (10 mL) | 1 | บรรเทาอาการกรดไหลย้อน ปวดแสบท้อง | antireflux and antacids | missing |
| 22 | 51001020224014 | Gaviscon Advance Peppermint 150 ml | 1 | ใช้หลังอาหารและก่อนนอนตามขนาดที่แพทย์หรือฉลากกำหนด | Use after meals and at bedtime as directed. | missing |
| 23 | 51001030504002 | Berclomine Syr 60 mL | 1 | (เขย่าขวดก่อนทานยา) ยาแก้ปวดท้อง | (Shake Well Before Use) For Stomach Pain | missing |
| 24 | 51001030601001 | Ganaton 50 Mg Tab | 1 | (ควรทานก่อนอาหาร ครึ่ง ชั่วโมง)  ยาเพิ่มการเคลื่อนไหวของทางเดินอาหาร | (Take Half An Hour Before Meal) Gastroprokinetic Drug | missing |
| 25 | 51001030601002 | Domperidone 10 mg TABLET | 1 | (ทานยาก่อนอาหารครึ่งชั่วโมง) ยาแก้คลื่นไส้-อาเจียน-ท้องอืด | (Take Half an Hour Before Meal) For Nausea-Vomiting | missing |
| 26 | 51001030601003 | Motilium 10 Mg Tab | 1 | รับประทานก่อนอาหาร15–30นาที ตามแพทย์สั่ง | Take 15–30 min before meals as prescribed. | missing |
| 27 | 51001030601004 | Domperidone 1 mg/mL SUSP 30 mL | 1 | รับประทานก่อนอาหาร15–30นาที ตามแพทย์สั่ง | Take 15–30 min before meals as prescribed. | missing |
| 28 | 51001030601005 | Motilium (1Mg/Ml)Susp 30Ml | 1 | รับประทานก่อนอาหาร15–30นาที ตามแพทย์สั่ง | Take 15–30 min before meals as prescribed. | missing |
| 29 | 51001060102004 | Picoprep POWDER for Oral Solution | 1 | ละลาย/ผสมน้ำตามคำแนะนำ แล้วรับประทานตามแพทย์สั่ง | Dissolve/mix as directed, then take as prescribed. | missing |
| 30 | 51001060124003 | Amitiza Soft CAPSULE 24 mcg(ยานอกบัญชี) | 1 | รับประทานพร้อมอาหารและน้ำ กลืนทั้งแคปซูล | Take with food and water; swallow capsule whole. | missing |
| 31 | 51001070203001 | Dehecta Susp Sachet(3 G/20 Ml) | 1 | ใช้ตามแพทย์สั่ง และแยกจากยารับประทานอื่นอย่างน้อย2ชม. | Use as prescribed; separate from other oral medicines by at least 2 h. | missing |
| 32 | 51001070203003 | Smecta Powder | 1 | (ทานห่างจากยาอื่น 1 ชั่วโมง   ยา 1 ซอง ผสมน้ำ 50 ซีซี ก่อนทาน) | 1 pack mix in 50 mL of water,take after other drugs 1 hr. | missing |
| 33 | 51001070203006 | SmectaGO (Caramel-Coco) SUSP 3 g | 3 | ใช้ตามแพทย์สั่ง และแยกจากยารับประทานอื่นอย่างน้อย2ชม. | Use as prescribed; separate from other oral medicines by at least 2 h. | missing |
| 34 | 51001070503002 | Salazopyrin-EN TABLET (500 mg) | 1 | (ทานหลังอาหารทันที,ดื่มน้ำตามมากๆ,ทานจนหมด) | ( Take immediately after meals and drink plenty of water. Take Until Finished) | missing |
| 35 | 51001070601007 | Biogaia Chewable | 1 | ทานเวลาท้องเสียหรือถ่ายเหลว (เคี้ยวให้ละเอียดก่อนกลืน) | For Diarrhea (chew before swallow) | missing |
| 36 | 51001090101002 | Gaszym TABLET | 1 | ห้ามบดหรือเคี้ยวเม็ดยา  ยาช่วยย่อย | Do Not Chew or Crush   For digestion | missing |
| 37 | 51001090101003 | Creon-10000 Cap(ยานอกบัญชี) | 1 | รักษาภาวะตับอ่อนทำงานบกพร่อง (ห้ามบด เคี้ยว หรืออม ยา) | — | missing |
| 38 | 51001100208021 | Sitagliptin 100 mg TABLET | 1 | ยาลดระดับน้ำตาลในเลือด, อาจทำให้เกิดอาการเวียนศีรษะ ปวดศีรษะ | For Diabetes, may cause dizziness, headache | missing |
| 39 | 51001100210003 | Trulicity Prefilled Pen (1.5 mg/0.5 mL)(ยานอกบัญชี) | 2 | ฉีดใต้ผิวหนังบริเวณต้นแขน ต้นขา หรือ หน้าท้อง | Inject subcutaneously into the upper arm, thigh, or abdomen | missing |
| 40 | 51001100224001 | Victoza Inj (18 Mg/3 Ml)&gt;&lt;Prefilled Pen (ยานอกบัญชี) | 3 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง,เปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ไม่เกิน 30 วัน | Kept in a Refrigerator (Not freeze),After opened  keep in room temperature not more than 30 days | missing |
| 41 | 51001100224004 | Forxiga TABLET (10 mg)(ยานอกบัญชี) | 1 | ยารักษาโรคเบาหวาน (อาจพบอาการปัสสาวะบ่อย ปัสสาวะแสบขัด) | Diabetes medication (may cause frequent urination or painful urination) | missing |
| 42 | 51001100224011 | Jardiance TABLET (10 mg) | 1 | ปัสสาวะบ่อยได้ ดื่มน้ำให้พอ หากแสบขัดหรือคันอวัยวะเพศ ให้พบแพทย์ | Urination may increase; stay hydrated and report urinary/genital symptoms. | missing |
| 43 | 51001100224026 | Rybelsus (3 mg) TABLET | 1 | ท้องว่างตอนเช้า ดื่มน้ำไม่เกิน120มล. รอ≥30นาทีก่อนอาหาร/ยาอื่น | Take fasting on waking with ≤120 mL water; wait ≥30 min before food/other meds. | missing |
| 44 | 51001100224027 | Rybelsus (14 mg) TABLET | 1 | ท้องว่างตอนเช้า ดื่มน้ำไม่เกิน120มล. รอ≥30นาทีก่อนอาหาร/ยาอื่น | Take fasting on waking with ≤120 mL water; wait ≥30 min before food/other meds. | missing |
| 45 | 51001100224035 | Mounjaro Kwikpen 2.5 mg/0.6 mL INJ PFP | 1 | ยาช่วยควบคุมระดับน้ำตาลในเลือด หากยังไม่เปิดใช้เก็บที่อุณหภูมิ 2-8 C ห้ามแช่แข็ง | For DM type2 | missing |
| 46 | 51001100224036 | Mounjaro Kwikpen 5 mg/0.6 mL INJ PFP | 1 | ยาช่วยควบคุมระดับน้ำตาลในเลือด หากยังไม่เปิดใช้เก็บที่อุณหภูมิ 2-8 C ห้ามแช่แข็ง | For DM type2 | missing |
| 47 | 51001100224038 | Mounjaro Kwikpen 15 mg/0.6 mL INJ PFP(ยานอกบัญชี) | 1 | ยาช่วยควบคุมระดับน้ำตาลในเลือด หากยังไม่เปิดใช้เก็บที่อุณหภูมิ 2-8 C ห้ามแช่แข็ง | For DM type2 | missing |
| 48 | 51001100224041 | Mounjaro Kwikpen 7.5 mg/0.6 mL INJ PFP | 1 | ยาช่วยควบคุมระดับน้ำตาลในเลือด หากยังไม่เปิดใช้เก็บที่อุณหภูมิ 2-8 C ห้ามแช่แข็ง | For DM type2 | missing |
| 49 | 51001110201001 | Centrum Tab | 3 | วิตามิน-ยาบำรุง | Vitamin With Mineral | missing |
| 50 | 51001111002001 | Caltrate Plus Tab | 3 | แคลเซียม/ with vitamins | Calcium/with Vitamins | missing |
| 51 | 51001120124004 | Cdr Orange Eff. Tablet(15'S) | 1 | แคลเซียม,( ยา 1 เม็ดละลายน้ำ 1 แก้ว ) | Calcium ,(Dissolve 1 tablet in a glass of water ) | missing |
| 52 | 51001160124001 | Thiogamma TABLET (600 mg) | 1 | ห้ามใช้ในผู้ป่วยอายุต่ำกว่า 18 ปี | ห้ามใช้ในผู้ป่วยอายุต่ำกว่า 18 ปี | missing |
| 53 | 51002010103002 | Brilinta Tablet (90 Mg) | 1 | อาจเลือดออก/ช้ำง่าย หากเลือดไม่หยุด ปัสสาวะเป็นเลือด หรือถ่ายดำ ให้พบแพทย์ | Bleeding/bruising may occur; seek care for persistent bleeding or black stools. | missing |
| 54 | 51002010103004 | Effient Tablet (10 Mg)(ยานอกบัญชี) | 1 | (หากมีผื่นขึ้นหรือมีจ้ำเลือด ให้ปรึกษาแพทย์) | (Should Inform Doctor Of Side Effect During The Treatment) | missing |
| 55 | 51002010104001 | Opalmon TABLET 5 mcg | 1 | ลดความเจ็บปวด, ชาปลายประสาท อาจมีอาการคลื่นใส้หลังรับประทานยา | — | missing |
| 56 | 51002010105001 | Pradaxa Capsule (110 Mg)(ยานอกบัญชี) | 2 | รับประทานยาแล้วดื่มน้ำตามมากๆ, ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | Drink plenty of water after take medicine, Do Not Chew or Crush | missing |
| 57 | 51002010105002 | Pradaxa Capsule (150 Mg)(ยานอกบัญชี) | 2 | รับประทานยาแล้วดื่มน้ำตามมากๆ, ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | Drink plenty of water after take medicine, Do Not Chew or Crush | missing |
| 58 | 51002010105003 | Pradaxa Capsule (75 Mg)  (ยานอกบัญชี) | 2 | รับประทานยาแล้วดื่มน้ำตามมากๆ, ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | Drink plenty of water after take medicine, Do Not Chew or Crush | missing |
| 59 | 51002010124002 | Xarelto TABLET (15 mg) | 3 | กินพร้อมอาหาร; ระวังเลือดออก/ช้ำง่าย หากเลือดไม่หยุดหรือถ่ายดำ ให้พบแพทย์ | Take with food; watch for unusual bleeding/bruising or black stools. | missing |
| 60 | 51002010124003 | Xarelto TABLET (20 mg) | 3 | กินพร้อมอาหาร; ระวังเลือดออก/ช้ำง่าย หากเลือดไม่หยุดหรือถ่ายดำ ให้พบแพทย์ | Take with food; watch for unusual bleeding/bruising or black stools. | missing |
| 61 | 51002010124011 | Rivaroxaban 20 mg TABLET(ยานอกบัญชี) | 2 | กินพร้อมอาหาร; ระวังเลือดออก/ช้ำง่าย หากเลือดไม่หยุดหรือถ่ายดำ ให้พบแพทย์ | Take with food; watch for unusual bleeding/bruising or black stools. | missing |
| 62 | 51002010124015 | Rivaroxaban 15 mg TABLET(ยานอกบัญชี) | 1 | กินพร้อมอาหาร; ระวังเลือดออก/ช้ำง่าย หากเลือดไม่หยุดหรือถ่ายดำ ให้พบแพทย์ | Take with food; watch for unusual bleeding/bruising or black stools. | missing |
| 63 | 51002020224001 | Revolade Tablet(25 Mg)(ยานอกบัญชี) | 1 | ห้ามหักแบ่ง เคี้ยว หรือบดเม็ดยา | Swallow tablets whole; Do not split, chew, or crush. | missing |
| 64 | 51002030102002 | EUROfer Chewable Tab(ยานอกบัญชี) | 1 | อุจจาระอาจดำได้ หากดำเหนียวผิดปกติหรือมีเลือด ให้พบแพทย์ | Stools may turn dark; seek care for tarry stools or visible blood. | missing |
| 65 | 51002030104001 | Maltofer  Fol Tablet | 1 | อุจจาระอาจดำได้ หากดำเหนียวผิดปกติหรือมีเลือด ให้พบแพทย์ | Stools may turn dark; seek care for tarry stools or visible blood. | missing |
| 66 | 51002030105003 | Ferli-6 Tab | 1 | อุจจาระอาจดำได้ หากดำเหนียวผิดปกติหรือมีเลือด ให้พบแพทย์ | Stools may turn dark; seek care for tarry stools or visible blood. | missing |
| 67 | 51002030105005 | Ferlo-B-Cal TABLET | 1 | ทานยานี้อุจจาระอาจเป็นสีดำ, ไม่ทานพร้อมนม ยาลดกรด แคลเซียม | Black Stool May Occur, Do Not Take With Milk Antacid Calcium | missing |
| 68 | 51002030105007 | Nataral-Ez TABLET | 1 | ทานยานี้อุจจาระอาจเป็นสีดำ , ไม่ทานพร้อมนม ยาลดกรด แคลเซียม | Black Stool May Occur, Don't Take With Milk Antacid Calcium | missing |
| 69 | 51002030201003 | Methycobal 500 Mcg Tab | 1 | บำรุงปลายประสาท | Vitamin B12 | missing |
| 70 | 51002030201004 | Mecobalamin 500 mcg TABLET | 1 | บำรุงปลายประสาท (คลื่นไส้, อาเจียน) | — | missing |
| 71 | 51002030201012 | Fercirol (folic acid 550 mcg + iron 100 mg) CAPSULE | 1 | ทานยานี้อุจจาระอาจเป็นสีดำ, ไม่ทานพร้อมนม ยาลดกรด แคลเซียม | Black Stool May Occur, Do Not Take With Milk Antacid Calcium | missing |
| 72 | 51002050203001 | Glyceol Infusion 500Ml(ยานอกบัญชี) | 1 | for use in the management of increased intracranial pressure and cerebral edema | for use in the management of increased intracranial pressure and cerebral edema | missing |
| 73 | 51002052401001 | Dipotassium Phosfate Inj(20 Meq/20Ml)Amp | 2 | K+ 1 mmol/ml  HPO4  0.5 mmol/ml 1 mEq/ml | K+ 1 mmol/ml  HPO4  0.5 mmol/ml 1 mEq/ml | missing |
| 74 | 51002052401003 | Sodium Bicarb 7.5% INJ 50 mL Amp | 1 | 7.5%=3.75g/50ml= 44.6mEq/50ml | 7.5%=3.75g/50ml= 44.6mEq/50ml | missing |
| 75 | 51002052401004 | Glycophos Concentrate (20Ml) Vial | 1 | Each mL contains Phosphate 1 mMol, Sodium 2 mMol | Each mL contains Phosphate 1 mMol, Sodium 2 mMol | missing |
| 76 | 51002052401006 | Custodiol HTK SOLUTION (2000 mL) | 1 | ใช้โดยบุคลากรทางการแพทย์/ตามวิธีที่ได้รับการฝึกเท่านั้น | Use only by healthcare staff or exactly as professionally trained. | missing |
| 77 | 51003010224004 | Caduet (10/40 Mg) Tab | 1 | ยาลดไขมันและระดับไขมันในเลือด, อาจเกิดอาการเวียนศรีษะขณะทานยานี้ | For hyperlipidemia and hypertension,  Maybe have dizziness | missing |
| 78 | 51003010502003 | Coralan Tablet (5 Mg)(ยานอกบัญชี) | 1 | หลีกเลี่ยงการดื่มน้ำ grapefruit ร่วมกับการรับประทานยานี้ | Avoid excessive consumption of grapefruit juice | missing |
| 79 | 51003030501002 | Amiloride / HCTZ (5/50mg.) TABLET | 1 | ยาขับปัสสาวะ | Diuretic | missing |
| 80 | 51003040124001 | Cerebrolysin 10 Ml Inj(ยานอกบัญชี) | 2 | 2ml-sc 5ml-IM 10-30 ml mix 250 ml NSS 1-2 hrs | 2ml-sc 5ml-i.m 10-30 ml mix 250 ml NSS 1-2 hrs | missing |
| 81 | 51003050101002 | Doproct Rectal Suppo | 1 | ( แกะยาออกจากฟลอยด์ก่อนเหน็บ) ควรเก็บยาในตู้เย็น | ( Keep In Refrigerator)  Antihaemorrhoid | missing |
| 82 | 51003050101006 | Proctosedyl Oint 15 Gm | 1 | ทาบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area; external use only. | missing |
| 83 | 51003080301001 | Madiplot 10 Mg Tab | 1 | รักษาโรคความดันโลหิตสูง | Hypertension | missing |
| 84 | 51003080301005 | Manidipine 10 mg TABLET | 1 | รักษาโรคความดันโลหิตสูง | Hypertension | missing |
| 85 | 51003090301001 | Edarbi TABLET (40 mg) | 1 | D | D | missing |
| 86 | 51003090301003 | Edarbyclor TABLET (40/12.5 mg) | 1 | D | D | missing |
| 87 | 51003090301004 | Kanarb FC TABLET 60 mg(ยานอกบัญชี) | 1 | ยาลดความโลหิต | Antihypertensive drug | missing |
| 88 | 51003090402002 | Exforge (5/160Mg) Tab | 2 | ยาลดความดัน (หากปวดกล้ามเนื้อหรืออ่อนแรงให้หยุดยาทันที) | — | missing |
| 89 | 51003100101001 | Livalo Tablet(2 Mg) | 1 | ยาลดไขมันในเลือด | Antihyperlipidaemia | missing |
| 90 | 51003100101001 | Livalo Tablet(2 Mg) | 3 | หากปวดกล้ามเนื้อรุนแรงให้กลับมาพบแพทย์ทันที | Rhabdomyolysis | missing |
| 91 | 51003100101007 | Pitavastatin Calcium Tablet (2 mg) | 1 | ยาลดไขมันในเลือด | Antihyperlipidaemia | missing |
| 92 | 51003100201002 | Vytorin 10/20 Mg Tab  (ยานอกบัญชี) | 1 | X    ยาลดไขมันในเลือด | X    Antihyperlipidaemia | missing |
| 93 | 51003100201010 | Atozet 10/20 mg FC TABLET | 1 | X  ยาลดไขมันในเลือด: หากมีอาการปวดเมื่อยกล้ามเนื้อรุนแรงให้หยุดยาและปรึกษาแพทย์ | X     ( antihyperlipidemia ) | missing |
| 94 | 51003100201011 | Atozet 10/40 mg FC TABLET | 1 | ยาลดไขมันในเลือด | ( antihyperlipidemia ) | missing |
| 95 | 51004010103005 | Candacort Crean (15 G)(ยานอกบัญชี) | 1 | ทาบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area; external use only. | missing |
| 96 | 51004020103001 | White Vaseline B.P. (Gm) | 1 | 4( ยาใชัภายนอก ห้ามรับประทาน ) | 4( For External Use Only ) | missing |
| 97 | 51004030124005 | Iodoflex  5 G (6X4 Cm) | 1 | ใช้ปิดแผลตามวิธีที่บุคลากรทางการแพทย์แนะนำ | Use on wounds as directed by a healthcare professional. | missing |
| 98 | 51004030124006 | Iodoflex  10 G (8X6 Cm) | 1 | ใช้ปิดแผลตามวิธีที่บุคลากรทางการแพทย์แนะนำ | Use on wounds as directed by a healthcare professional. | missing |
| 99 | 51004030124007 | Mebo Ointment 0.25% (40 G) | 1 | ยาใช้ภายนอก ห้ามรับประทาน | For external use only | missing |
| 100 | 51004060201001 | Silver Sulfadiazine Cream 1 % 450 G G | 1 | ยาใช้ภายนอก ห้ามรับประทาน | For external use only | missing |
| 101 | 51004060202001 | Podophyllin 25% Paint Bot | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) | External use only | missing |
| 102 | 51004070203007 | DiproSALIC Ointment (5 gm) (TUBE) | 1 | ทาบางๆ บริเวณที่เป็น ( ยาใชัภายนอก ห้ามรับประทาน ) | Apply thinly on affected area ( For External Use Only ) | missing |
| 103 | 51004070301001 | fuciDIN H Cream 5 Gm | 1 | ยาใช้ภายนอก ห้ามรับประทาน | EXTERNAL USE ONLY | missing |
| 104 | 51004070303011 | Fucicort Cream  5 Gm | 1 | ยาใช้ภายนอก ห้ามรับประทาน | EXTERNAL USE ONLY | missing |
| 105 | 51004080124002 | Potassium Permanganate Crystal(ยานอกบัญชี) | 1 | ต้องเจือจางตามคำสั่งก่อนใช้ ห้ามใช้ผลึกสัมผัสผิวโดยตรง | Dilute exactly as directed; never apply crystals directly to skin. | missing |
| 106 | 51004080124004 | Oxoferine Solution 50 Ml(ยานอกบัญชี) | 1 | ใช้ภายนอกบริเวณแผลตามคำแนะนำของบุคลากรทางการแพทย์ | Use externally on wounds as directed by healthcare staff. | missing |
| 107 | 51004100124006 | Cast Comfort Bottle (200Ml) | 1 | ใช้ภายนอกบริเวณเฝือกตามฉลาก หลีกเลี่ยงตาและแผลเปิด | External use around the cast as labeled; avoid eyes and open wounds. | missing |
| 108 | 51004100124013 | Cast Comfort Soothing Spray 200 mL | 1 | ใช้ภายนอกบริเวณเฝือกตามฉลาก หลีกเลี่ยงตาและแผลเปิด | External use around the cast as labeled; avoid eyes and open wounds. | missing |
| 109 | 51004110106003 | Verrumal Solution 13 Ml | 1 | แต้มเฉพาะหูดตามแพทย์สั่ง หลีกเลี่ยงผิวปกติและดวงตา | Apply only to the wart as prescribed; avoid normal skin and eyes. | missing |
| 110 | 51004110106005 | TCA 50% SOLUTION (mL) | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) | External use only | missing |
| 111 | 51004110124045 | Regen - D Gel (150 Mcg/G) ( 15 G)  (ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น | Keep In Refrigerator | missing |
| 112 | 51004110124074 | Easyef OINTMENT (10 g)  (ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น | Keep In Refrigerator | missing |
| 113 | 51007010124002 | Gynoflor Tablet Vaginal Suppo | 1 | เก็บยาในตู้เย็น | keep in refrigerator | missing |
| 114 | 51007030101007 | Yasmin Tab (21'S) | 1 | รับประทานวันละครั้งเวลาเดิมทุกวัน ตามลำดับบนแผงยา | Take once daily at the same time, following the pack order. | missing |
| 115 | 51007030101008 | Yaz Tab (24 &amp; 4 'S) | 1 | X | X | missing |
| 116 | 51007030101012 | Diane-35 TABLETS (21’s)(ยานอกบัญชี) | 1 | รับประทานวันละครั้งเวลาเดิมทุกวัน ตามลำดับบนแผงยา | Take once daily at the same time, following the pack order. | missing |
| 117 | 51007030102001 | Belara Tablet (21'S)(ยานอกบัญชี) | 1 | X   ( ทานหมดแผงแล้ว เว้น 7 วัน ก่อนเริ่มแผงใหม่ ) | X   ( After Following 3 Weeks Tablet, Taking 1 week off And Each New Pack Will  Start  On The Same Day Of The Week.) | missing |
| 118 | 51007030103001 | Cerazette Tablet (0.075 Mg)(28'S)(ยานอกบัญชี) | 1 | รับประทานวันละครั้งเวลาเดิมทุกวัน ตามลำดับบนแผงยา | Take once daily at the same time, following the pack order. | missing |
| 119 | 51007030103002 | Implanon NXT IMPLANT (68mg)(ยานอกบัญชี) | 1 | ใส่และถอดโดยบุคลากรทางการแพทย์ตามกำหนด | Insertion and removal must be done by healthcare professionals. | missing |
| 120 | 51007030301005 | Cyclo-Progynova Tab (21'S)(ยานอกบัญชี) | 1 | X  (หมดแต่ละชุด เว้น 7วัน จึงเริ่มยาชุดใหม่) | X   (After Finished Each Set, Stop 7 Days, Then Start Another Set) | missing |
| 121 | 51007030601006 | Nextstellis 3/14.2 mg TABLET (28'S) | 1 | X | X | missing |
| 122 | 51007032402001 | Medabon (200 mg/200 mcg) TABLET (5'S)(ยานอกบัญชี) | 1 | ยายุติการตั้งครรภ์, อาจมีอาการคลื่นใส้ อาเจียน ปวดศรีษะ | ยายุติการตั้งครรภ์, อาจมีอาการคลื่นใส้ อาเจียน ปวดศรีษะ | missing |
| 123 | 51007040203001 | Uralyt-U Granules | 1 | (ผสมยา 1 ช้อนตวง ในน้ำ 1 แก้ว, ดื่มน้ำตามมากๆ)(1ช้อน=2.5กรัม) | (Mix 1 Spoonful With 1 Glass Of Water and Drink A Lot Of Water )(1Spoon=2.5Gm) | missing |
| 124 | 51007040224001 | Rowatinex Cap(ยานอกบัญชี) | 1 | (ทานยาก่อนอาหารครึ่งชั่วโมง) | (Take Half an Hour Before Meal) | missing |
| 125 | 51007040324007 | Beova 50 mg TABLET (นอกบัญชี) | 1 | รักษาภาวะกระเพาะปัสสาวะบีบตัวไวเกิน (หากปัสสาวะลำบากให้รีบปรึกษาแพทย์) | For overactive bladder: urinary urgency, urinary frequency and urge incontinence. | missing |
| 126 | 51008030301007 | Lugol'S Solution (mL) (ยานอกบัญชี) | 1 | ใช้ตามวิธีและขนาดที่แพทย์สั่ง โปรดตรวจสอบเส้นทางใช้ก่อนใช้ | Use exactly as prescribed; verify the intended route before use. | missing |
| 127 | 51010010101001 | Tygacil 50 Mg Inj(ยานอกบัญชี) | 2 | IV infusion ช้าๆด้วยอัตราเร็วประมาณ 30-60 นาที | Slowly IV infusion at a rate of 30-60 minutes | missing |
| 128 | 51010010318002 | Unasyn 750 Mg Tab | 1 | (ทานยาติดต่อกันทุกวันจนยาหมด),ยาฆ่าเชื้อ | (Take Until Finished) , Antibiotic | missing |
| 129 | 51010010318003 | Amoxi/Clav 625 mg TABLET | 1 | (ทานยาติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take Until Finished) Antibiotic | missing |
| 130 | 51010010318006 | Amoxi/Clav 1000 mg TABLET | 1 | (ทานยาติดต่อกันทุกวันจนยาหมด),(ถ้ายังไม่ทาน-อย่าแกะเม็ดยาออกจากแผง)ยาฆ่าเชื้อ | (Take Until Finished)(Store in the original package), Antibiotic | missing |
| 131 | 51010010318007 | Augmentin 1Gm Tab | 1 | (ทานยาติดต่อกันทุกวันจนยาหมด),(ถ้ายังไม่ทาน-อย่าแกะเม็ดยาออกจากแผง)ยาฆ่าเชื้อ | (Take Until Finished)(Store in the original package), Antibiotic | missing |
| 132 | 51010010318012 | Amoxi/Clav ES 642.9 mg/5mL SUSP 70 mL | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันทุกวันจนหมด,เก็บในตู้เย็น หลังผสมอยู่ได้ 7 วัน) | Antibiotic, Take Until Finished, after mixing can kept in refrigerator for 7 days | missing |
| 133 | 51010010318013 | Augmentin Es 642.9 Mg 50 Ml Syr | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันทุกวันจนหมด,เก็บในตู้เย็น หลังผสมอยู่ได้ 10 วัน) | Antibiotic, Take Until Finished, after mixing can kept in refrigerator for 10 days | missing |
| 134 | 51010010318021 | Augmentin-457 Bid F Syrup 70Ml | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันทุกวันจนหมด,เก็บในตู้เย็น หลังผสมอยู่ได้ 7 วัน) | Antibiotic, Take Until Finished, After mixing can kept in refrigerator for 7 days | missing |
| 135 | 51010010318030 | Amoxi/Clav 457mg/5mL SUSP 70 mL | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันทุกวันจนหมด, หลังผสมอยู่ได้ 7 วัน เมื่อเก็บในตู้เย็น) | Antibiotic, Take Until Finished, After mixing can kept in refrigerator for 7 days | missing |
| 136 | 51010010318034 | Unasyn Pos 250Mg/5Ml (60Ml)(ยานอกบัญชี) | 1 | เขย่าขวดก่อนใช้ ตวงด้วยอุปกรณ์ตวงยา รับประทานตามแพทย์สั่ง | Shake well; measure with a dosing device and take as prescribed. | missing |
| 137 | 51010010408004 | Invanz 1 Gm Inj | 2 | Administration-IV infuse over 30 mins or I.M | Administration-IV infuse over 30 mins or I.M | missing |
| 138 | 51010010505003 | Co-Trimoxazole (400/80 mg) TABLET | 1 | (ทานจนหมด ดื่มน้ำตามมากๆ) ยาฆ่าเชื้อ | (Take Until Finished-Drink A Lot Of Water) Antibiotic | missing |
| 139 | 51010010505005 | Co-Trimoxazole Syr 60 Ml Bot | 1 | (ดื่มน้ำตามมากๆ,ทานจนหมด) ยาฆ่าเชื้อ | (Take With Lot Of Water ,Until Finished) Antibiotic | missing |
| 140 | 51010010505010 | Bacin (400/80 mg) INJ Amp 5 mL | 2 | ห้ามแช่เย็น,IV infusion 30-90 mins | Do not refigerate,IV infusion 30-90 mins | missing |
| 141 | 51010010601004 | Miotin (200Mg/5Ml) Dry Syrup 60Ml(ยานอกบัญชี) | 1 | ทานติดต่อกันจนหมดยาฆ่าเชื้อ เก็บในตู้เย็นหลังผสมได้ 7 วันที่อุณหภูมิ4-8 C | (Take Until Finished)  AntibioticKept in refrigerator  after mixing 7 days at temp 4-8 C | missing |
| 142 | 51010010601017 | Amoxi/Clav ES 642.9 mg/5mL SUSP 100 mL | 1 | เขย่าขวดก่อนใช้ ตวงยาให้ถูก และใช้ยาให้ครบตามแพทย์สั่ง แม้อาการดีขึ้น | Shake well, measure accurately, and complete the prescribed course. | (not set) |
| 143 | 51010010601039 | Amoxicillin/Clavulanic SUSP (457mg/5mL)(70 mL) | 1 | เขย่าขวดก่อนใช้ ตวงยาให้ถูก และใช้ยาให้ครบตามแพทย์สั่ง แม้อาการดีขึ้น | Shake well, measure accurately, and complete the prescribed course. | (not set) |
| 144 | 51010011301002 | Gracevit Tablet( 50 Mg) | 1 | (ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ)ยาฆ่าเชื้อ | (Take Till Finished do not take with milk antacid calcium iron compound) Antibiotic | missing |
| 145 | 51010020124002 | Mycamine Inj (50 Mg) Vial(ยานอกบัญชี) | 2 | Recon D5W,NSS 5 ml (2-8C 24 hrs), Dilute D5W,NSS 100 mL | Recon D5W,NSS 5 ml (2-8C 24 hrs), Dilute D5W,NSS 100 mL | missing |
| 146 | 51010040113009 | Forecox-Trac (275/75/400/150 mg) TABLET(ยานอกบัญชี) | 1 | (อาจทำให้ปัสสาวะมีสีส้มแดง,ทานจนหมด)(ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | (Reddish coloured urine may occur)(Take untill finished)(Take 1 hour before meals or 2 hours after meals) | missing |
| 147 | 51010050106003 | Baraclude (0.5 Mg) Tablet(ยานอกบัญชี) | 1 | ท้องว่าง อย่างน้อย2ชม.ก่อนหรือหลังอาหาร | Take on an empty stomach, at least 2 h before or after food. | missing |
| 148 | 51010050106010 | Entecavir SYRUP (210 mL) | 1 | ท้องว่าง อย่างน้อย2ชม.ก่อนหรือหลังอาหาร | Take on an empty stomach, at least 2 h before or after food. | missing |
| 149 | 51010050106012 | Vemlidy FC TABLET 25 mg(ยานอกบัญชี) | 1 | รับประทานพร้อมอาหาร ตามแพทย์สั่ง | Take with food as prescribed. | missing |
| 150 | 51010050106013 | Entecavir 0.5 mg TABLET(ยานอกบัญชี) | 1 | ท้องว่าง อย่างน้อย2ชม.ก่อนหรือหลังอาหาร | Take on an empty stomach, at least 2 h before or after food. | missing |
| 151 | 51010050116001 | Myhep All (Sofosbuvir400/Velpatasvir100mg)(ยานอกบัญชี) | 1 | รับประทานเวลาเดิมทุกวัน พร้อมหรือไม่พร้อมอาหารก็ได้ | Take at the same time daily, with or without food. | missing |
| 152 | 51010050118018 | Trustiva (600/200/300 mg) TABLET (ยานอกบัญชี) | 1 | รับประทานขณะท้องว่าง ควรก่อนนอน กลืนทั้งเม็ด | Take on an empty stomach, preferably at bedtime; swallow whole. | missing |
| 153 | 51010050124004 | Teevir (600/200/300 mg) TABLET | 1 | รับประทานขณะท้องว่าง ควรก่อนนอน กลืนทั้งเม็ด | Take on an empty stomach, preferably at bedtime; swallow whole. | missing |
| 154 | 51010050124005 | Edurant TABLET (25 mg) | 1 | รับประทานพร้อมมื้ออาหาร กลืนทั้งเม็ด | Take with a meal; swallow the tablet whole. | missing |
| 155 | 51010050124049 | Molnupiravir 200 Mg Cap (Lagevrio-MSD) | 1 | กลืนทั้งแคปซูล ห้ามเปิด/บด/เคี้ยว รับประทานตามแพทย์สั่ง | Swallow capsules whole; do not open, crush, or chew. | missing |
| 156 | 51010050124056 | Molnupiravir 200 Mg Capsule (FREE) | 1 | กลืนทั้งแคปซูล ห้ามเปิด/บด/เคี้ยว รับประทานตามแพทย์สั่ง | Swallow capsules whole; do not open, crush, or chew. | missing |
| 157 | 51010050124057 | Paxlovid TABLET (150/100 mg)(SET)(NHSO) | 1 | กลืนทั้งเม็ด ห้ามบด/เคี้ยว ใช้ตามชุดยาและแพทย์สั่ง | Swallow tablets whole; follow the prescribed dose pack. | missing |
| 158 | 51010050124062 | Molnupiravir 200 mg CAPSULE | 1 | กลืนทั้งแคปซูล ห้ามเปิด/บด/เคี้ยว รับประทานตามแพทย์สั่ง | Swallow capsules whole; do not open, crush, or chew. | missing |
| 159 | 51010050124069 | Paxlovid (150/100 mg) TABLET (30'S)(ยานอกบัญชี) | 1 | ยาฆ่าเชื้อไวรัส | Antivirus | missing |
| 160 | 51010070110001 | Adacel Vaccine (0.5 Ml) Vial | 1 | Tdap (เก็บไว้ในตู้เย็น ห้ามแช่แช็ง) | Tdap, Kept in a Refrigerator (Not freeze) | missing |
| 161 | 51010070203001 | Twinrix Vaccine | 1 | HBV+HAV&gt;16 yrs.IM3 inj 0,1,6 mo.1-15yrs.IM 2inj.0,6mo | HBV+HAV&gt;16 yrs.IM3 inj 0,1,6 mo.1-15yrs.IM 2inj.0,6mo | missing |
| 162 | 51010070301003 | Boostrix Polio Vaccine (0.5Ml) Prefilled | 1 | DTP+Polio เก็บไว้ในตู้เย็น ห้ามแช่แช็ง | DTP+Polio Kept in a Refrigerator (Not freeze) | missing |
| 163 | 51010070301004 | Infanrix&amp; Ipv&amp;Hib Vaccine | 1 | DTP+IPV+Hib | Infanrix-IPV+Hib Vaccine (0.5 mL) | missing |
| 164 | 51010070301006 | PENTAXIM VACCINE (DTaP + IPV + HiB) | 1 | DTaP + IPV + HiB | DTaP + IPV + HiB | missing |
| 165 | 51010070301007 | Tetraxim Vaccine | 1 | DTaP + IPV | DTaP + IPV | missing |
| 166 | 51010070301009 | Infanrix-Hexa | 1 | DTPa+IPV+Hib+Hep B Vaccine | DTPa+IPV+Hib+Hep B Vaccine | missing |
| 167 | 51010070301010 | Hexaxim VACCINE (0.5mL) Prefilled @ | 2 | DTPa+IPV+Hib+Hep B Vaccine | DTPa+IPV+Hib+Hep B Vaccine | missing |
| 168 | 51010070301015 | ProQuad Vaccine(MMRV) 0.5 mL(ยานอกบัญชี) | 1 | เก็บในตู้เย็น | Keep in a refrigerator | missing |
| 169 | 51012010203006 | Lonsurf FC TABLET (15/6.14 mg) (20'S)(ยานอกบัญชี) | 1 | รักษาโรคมะเร็ง, ควรทานยานี้กับน้ำ 1 แก้วเต็ม | For cancer, The tablets must be taken with a glass of water | missing |
| 170 | 51012010203007 | Lonsurf FC TABLET (20/8.19 mg) (20'S)(ยานอกบัญชี) | 1 | รักษาโรคมะเร็ง, ควรทานยานี้กับน้ำ 1 แก้วเต็ม | For cancer, The tablets must be taken with a glass of water | missing |
| 171 | 51012010624006 | Staquis 2% OINTMENT 2.5 g | 1 | รักษาโรคภูมิแพ้ผิวหนัง | topical treatment of mild to moderate atopic dermatitis | missing |
| 172 | 51012010624006 | Staquis 2% OINTMENT 2.5 g | 2 | ห้ามใช้ในผู้ที่แพ้ยาคริสซาโบโรล | Contraindicated in patients with known hypersensitivity to crisaborole | missing |
| 173 | 51012012403024 | Opdivo INJ (100 mg/10 mL) Vial (FOC) | 2 | *** ยาแช่เย็น | Refrigerator | missing |
| 174 | 51012012403047 | Opdivo 120 mg/12 mL INJ Vial | 2 | *** ยาแช่เย็น | Refrigerator | missing |
| 175 | 51012012405022 | Ofev CAPSULE (100 mg)(ยานอกบัญชี) | 1 | รับประทานพร้อมอาหาร กลืนทั้งแคปซูล ห้ามบด/เคี้ยว | Take with food; swallow capsule whole; do not crush or chew. | missing |
| 176 | 51012012405025 | Tagrisso TABLET (80 mg)(ยานอกบัญชี) | 2 | ควรรับประทานยาในเวลาเดียวกันทุกวัน | Should take at the same time each day. | missing |
| 177 | 51012012405027 | Alecensa CAPSULE (150 mg) | 1 | รับประทานพร้อมอาหาร กลืนทั้งแคปซูล | Take with food; swallow capsules whole. | missing |
| 178 | 51012012405044 | Alecensa CAPSULE 150 mg (56'S) | 1 | รับประทานพร้อมอาหาร กลืนทั้งแคปซูล | Take with food; swallow capsules whole. | missing |
| 179 | 51012012405060 | Cabometyx 40 mg TABLET (30'S)(ยานอกบัญชี) | 1 | ยาต้านมะเร็ง, ควรเก็บยาในอุณหภูมิห้อง, ห่างจากแสงและความชื้น | — | missing |
| 180 | 51012012405063 | Alecensa CAPSULE 150 mg (56'S) (FOC) | 1 | รับประทานพร้อมอาหาร กลืนทั้งแคปซูล | Take with food; swallow capsules whole. | missing |
| 181 | 51012020224006 | Zytiga FC TABLET 500 mg(ยานอกบัญชี) | 2 | ท้องว่าง งดอาหาร2ชม.ก่อนและ1ชม.หลังยา กลืนทั้งเม็ด | Take fasting: no food 2 h before/1 h after; swallow whole. | missing |
| 182 | 51012020224007 | *Free*Zytiga FC TABLET 500 mg (FOC) | 1 | ท้องว่าง งดอาหาร2ชม.ก่อนและ1ชม.หลังยา กลืนทั้งเม็ด | Take fasting: no food 2 h before/1 h after; swallow whole. | missing |
| 183 | 51012020224015 | Abiraterone 500 mg TABLET (60'S) | 1 | ยารักษาโรคมะเร็งต่อมลูกหมาก อาจมีอาการบวมน้ำหลังรับประทาน | For Prostate cancer, may cause edema after take medication | missing |
| 184 | 51013010102001 | Aceo Capsule(90 Mg) | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 185 | 51013010124001 | ArTROdar 50 Mg Cap | 1 | (ไม่ทานพร้อมธาตุเหล็ก-นม-ยาเคลือบกระเพาะ) ยารักษาโรคข้อเสื่อม | Antirh(Do not take with milk-antacid-iron compound) Anti-osteoarthritiseumatic, Anti-inflammatory Analgesics | missing |
| 186 | 51013010124006 | Ketesse (25 mg) TABLET | 1 | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | Take after meal immediately) For Pain-Fever-Inflammation | missing |
| 187 | 51013010124007 | Tenoxicam 20 mg INJ Vial | 1 | Reconstitution with 2 mL with SWI , IM or IV bolus | Reconstitution with 2 mL with SWI , IM or IV bolus | missing |
| 188 | 51013010124009 | Ketesse 50 mg/2 mL INJ Amp | 1 | บรรเทาอาการปวดชนิดเฉียบพลันระดับรุนแรงปานกลางถึงรุนแรง | For moderate to severe pain | missing |
| 189 | 51013020103021 | Perskindol Cool Gel (100 Ml) | 1 | (ยาใชัภายนอก ห้ามรับประทาน) | (For External Use Only) | missing |
| 190 | 51013030203001 | Paracetamol/Orphenadrine (500/35 mg) TAB | 1 | (อาจทำให้ง่วงนอน) ยาคลายกล้ามเนื้อ, ไม่ควรทานเกิน 6 เม็ดต่อวัน | (It may cause drowsiness) Muscle Relaxant, Not take more than 6  tablets per day | missing |
| 191 | 51013030203002 | Norgesic Tab | 1 | (อาจทำให้ง่วงนอน) ยาคลายกล้ามเนื้อ, ไม่ควรทานเกิน 6 เม็ดต่อวัน | (It may cause drowsiness) Muscle Relaxant, Not take more than 6  tablets per day | missing |
| 192 | 51013030224001 | Biocalm 50 mg TABLET | 1 | (อาจทำให้ง่วงนอน) ยาคลายกล้ามเนื้อ | (It may cause drowsiness) Muscle Relaxant | missing |
| 193 | 51013030224004 | Myonal 50 Mg Tab | 1 | (อาจทำให้ง่วงนอน) ยาคลายกล้ามเนื้อ | (It may cause drowsiness) Muscle Relaxant | missing |
| 194 | 51013040101001 | Febuxostat 80 mg TABLET | 1 | (ทานยานี้แล้วให้ดื่มน้ำตามเยอะๆ)  ยาลดกรดยูริค | ( Drink A Lot Of Water) For treat gout | missing |
| 195 | 51013040101002 | FebURIC (80 mg) Tab. @ | 1 | ทานยานี้แล้วให้ดื่มน้ำตามมากๆ)  ยาลดกรดยูริค | ( Drink A Lot Of Water) | missing |
| 196 | 51013050224005 | Fosamax Plus TABLET (70 mg/5600 unit) | 1 | ก่อนอาหาร 30 นาทีและหลังทานยา 30 นาทีแรกไม่ควรนอนราบ | Take at least 30 min.before meal. Do not lie down for at least 30 mins. after taking | missing |
| 197 | 51014010202010 | Medicaine Inj(2 % 1 : 100,000)(1.8 Ml)Cartridge(ยานอกบัญชี) | 1 | สำหรับทำให้ชาในหัตถการทันตกรรมที่ใช้เวลานาน | For numbing dentistry that takes a long time | missing |
| 198 | 51014010202014 | Scandonest SP 2% INJ (1.8 mL) Cartridge | 1 | สำหรับทำให้ชาในหัตถการทันตกรรมที่ใช้เวลานาน | For numbing dentistry that takes a long time | missing |
| 199 | 51014010202015 | Septanest SP 4% INJ (1.7 mL) Cartridge | 1 | สำหรับทำให้ชาในหัตถการทันตกรรมที่ใช้เวลานาน | For numbing dentistry that takes a long time | missing |
| 200 | 51014010202022 | Xylocaine 2% Adrenaline (20Ml) Inj | 1 | เก็บไว้ในตู้เย็น มีอายุ 3 วันหลังเปิดใช้ | Kept In A Refrigerator ,Expired after opening for 3 days | missing |
| 201 | 51014010202033 | Lidocaine 2%/Adrenaline INJ Vial 50 mL | 3 | เก็บไว้ในตู้เย็น มีอายุ 7 วันหลังเปิดใช้ | Kept In A Refrigerator ,Expired after opening for 7 days | missing |
| 202 | 51014020101001 | Paracetamol/Codeine (300/15 mg) TABLET | 1 | (อาจทำให้ง่วงนอน ท้องผูก), ไม่ควรทานเกิน 10 เม็ดต่อวัน | (It may cause drowsiness and constipation), Not take more than 10  tablets per day | missing |
| 203 | 51014020124001 | Ultracet Caplet | 1 | แก้ปวด // ไม่ควรทานเกิน 8 เม็ดต่อวัน | For PAIN // Not take more than 8  tablets per day | missing |
| 204 | 51014020124006 | Skudexa TABLET (75/25 mg) | 1 | แก้ปวด-ลดอักเสบของข้อและกล้ามเนื้อ | For Pain-Inflammation | missing |
| 205 | 51014020124006 | Skudexa TABLET (75/25 mg) | 2 | ไม่ควรทานต่อเนื่องเกิน 5 วัน | Do not use more than 5 days. | missing |
| 206 | 51014020207002 | Acupan INJ (20 mg/2 mL) Amp | 1 | Should be given by slow IV infusion | Should be given by slow IV infusion | missing |
| 207 | 51014020301001 | Avamigran Tab | 1 | X  (รับประทานไม่เกิน 6 เม็ด/วัน  10 เม็ด/สัปดาห์) | X   (Not More Than 6 Tabs/Day  10 Tabs/Week) | missing |
| 208 | 51014020304004 | Nurtec 75 mg Disp TABLET | 2 | ให้แกะจากขอบ แล้วเคาะเม็ดยาออกมา ห้ามดันแผงขึ้นมา | ให้แกะจากขอบ แล้วเคาะเม็ดยาออกมา ห้ามดันแผงขึ้นมา | missing |
| 209 | 51014020324003 | Paracetamol/Tramadol (325/37.5mg) TABLET | 1 | แก้ปวด // ไม่ควรทานเกิน 8 เม็ดต่อวัน | For PAIN // Not take more than 8  tablets per day | missing |
| 210 | 51014040201001 | Stalevo ( 100/25/200 mg) TABLET | 1 | รับประทานตามเวลาเดิมทุกวัน จะพร้อมหรือไม่พร้อมอาหารก็ได้ | Take at consistent times; may take with or without food. | missing |
| 211 | 51014040203001 | Trivastal Retard 50 Mg Tab(ยานอกบัญชี) | 1 | (ห้ามเคี้ยว หรือ บดเม็ดยา) | Swallow whole, Do not chew or crush. | missing |
| 212 | 51014050308001 | Circadin Pr Tablet(2Mg) | 1 | ช่วยควบคุมการนอนหลับ (ไม่ควรขับรถหรือทำงานกับเครื่องจักรหลังรับประทาน) | ช่วยควบคุมการนอนหลับ (ไม่ควรขับรถหรือทำงานกับเครื่องจักรหลังรับประทาน) | missing |
| 213 | 51014060102001 | Zoloft ODT 50 mg Tablet(ยานอกบัญชี) | 1 | วางบนลิ้นให้ละลายแล้วกลืน รับประทานตามแพทย์สั่ง | Let dissolve on the tongue, then swallow; take as prescribed. | missing |
| 214 | 51018010124032 | Mar Plus 5% NASAL SPRAY (140 puffs) | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) | External Use Only | missing |
| 215 | 51018010124034 | Aqua Maris Baby Nasal Spray (50 mL) | 1 | สั่งน้ำมูกก่อนใช้ พ่นจมูกตามแพทย์สั่ง ห้ามปลายพ่นสัมผัสจมูก | Blow nose first; spray as prescribed and keep nozzle from touching the nose. | missing |
| 216 | 51018010124035 | Aqua Maris *STRONG* Nasal Spray (30 mL) | 1 | สั่งน้ำมูกก่อนใช้ พ่นจมูกตามแพทย์สั่ง ห้ามปลายพ่นสัมผัสจมูก | Blow nose first; spray as prescribed and keep nozzle from touching the nose. | missing |
| 217 | 51018020101027 | Strepsil Lozenge (8's) (Pack) | 1 | อมให้ละลายช้าๆ ในปาก ห้ามเคี้ยวหรือกลืนทั้งเม็ด | Let dissolve slowly in the mouth; do not chew or swallow whole. | missing |
| 218 | 51018020101030 | Strepsils Maxpro Honey&lt;(&gt;&amp;&lt;)&gt;Lemon Loz(16's) | 1 | (ไม่ควรใช้ยาเกิน 5 เม็ด/วัน และไม่ใช้ยาติดต่อกันเกิน 3 วัน) | (Do not take more than 5 lozenges/day, Do not take for more than 3 days) | missing |
| 219 | 51018020101033 | Strepsils Maxpro Direct Spray 8.75 mg | 1 | ไม่ควรใช้เกิน 15 กดต่อวัน | Do not exceed 15 puffs per day | missing |
| 220 | 51018030111002 | Berodual Inhaler | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the correct device technique and prescribed number of puffs. | missing |
| 221 | 51018030111015 | Symbicort Forte Turbuhaler (320/9 Mcg/D) | 1 | สูดยาตามวิธีที่สอน และบ้วนปากด้วยน้ำหลังใช้ทุกครั้ง | Inhale as instructed; rinse mouth with water and spit after each use. | missing |
| 222 | 51018030112001 | Trelegy Ellipta Inhalation Powd.(30 Dos)(ยานอกบัญชี) | 1 | สูดยาตามวิธีที่สอน และบ้วนปากด้วยน้ำหลังใช้ทุกครั้ง | Inhale as instructed; rinse mouth with water and spit after each use. | missing |
| 223 | 51018030303002 | Meptin-Mini 25 Mcg Tab | 1 | ยาขยายหลอดลม อาจทำให้ใจสั่น นอนไม่หลับ | Bronchodilator May cause palpitation, insomnia | missing |
| 224 | 51018030303003 | Meptin 50 Mcg Tab | 1 | ยาขยายหลอดลม อาจทำให้ใจสั่น นอนไม่หลับ | Bronchodilator May cause palpitation, insomnia | missing |
| 225 | 51018030303004 | Tolbin Expectorant 60 Ml | 1 | เขย่าขวดถ้าระบุ ตวงด้วยอุปกรณ์ตวงยา และใช้ตามฉลาก/แพทย์สั่ง | Shake if labeled; measure with a dosing device and use as directed. | missing |
| 226 | 51018030401001 | Puroxan 400 Mg Tab | 1 | ยาขยายหลอดลม (อาจทำให้เกิดอาการคลื่นไส้และอาเจียน) | Bronchodilator medication (may cause nausea and vomiting). | (not set) |
| 227 | 51018030424001 | Xolair 150 Mg. Inj (ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แช็ง | Kept In A Refrigerator do not freeze | missing |
| 228 | 51018030424001 | Xolair 150 Mg. Inj (ยานอกบัญชี) | 2 | Stability in Room temp (&lt; 25 C°): within 4 hours of reconstitution. Stability in Refrigerator (2-8 C°): within 8 hours following reconstitution | Stability in Room temp (&lt; 25 C°): within 4 hours of reconstitution. Stability in Refrigerator (2-8 C°): within 8 hours following reconstitution | missing |
| 229 | 51018030424004 | Foster MDI (100/6 mcg/D) (120Doses)(ยานอกบัญชี) | 1 | บ้วนปากด้วยน้ำหลังพ่นยาทุกครั้ง, (เก็บไว้ในตู้เย็น ห้ามแช่แช็ง) (หากเปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ 2 เดือน) | Gargle with water after inhale, Kept in a Refrigerator (Do not Freeze), Kept at Room temperature for 2 months after opened. | missing |
| 230 | 51018030424013 | Symbicort Rapihaler (160/4.5 mcg)(120 D)(ยานอกบัญชี) | 1 | สูดยาตามวิธีที่สอน และบ้วนปากด้วยน้ำหลังใช้ทุกครั้ง | Inhale as instructed; rinse mouth with water and spit after each use. | missing |
| 231 | 51018030424026 | Anoro Ellipta Inhalation Powder(30 Dose)(ยานอกบัญชี) | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the correct device technique and prescribed number of puffs. | missing |
| 232 | 51018050301006 | Fluifort Powder Sachet(2.7 G/5 G) | 1 | ละลาย/ผสมน้ำตามคำแนะนำ แล้วรับประทานตามแพทย์สั่ง | Dissolve/mix as directed, then take as prescribed. | missing |
| 233 | 51018050601009 | Tussis Mixture 60 mL | 1 | เขย่าขวดก่อนใช้ยา) ยาแก้ไอ 5 ซีซี = 1 ช้อนชา | (Shake Well Before Use)  For Cough | missing |
| 234 | 51018050601024 | Prospan Cough SYRUP (100 mL) | 1 | ยาแก้ไอ ละลายเสมหะ | Mucolytic | missing |
| 235 | 51018050601026 | Levodropropizine 30mg/5mL SYR 60 mL | 1 | ยาแก้ไอ | For cough | missing |
| 236 | 51018060124003 | Rupafin TABLET (10 mg)(ยานอกบัญชี) | 1 | (ทานยานี้แล้วอาจง่วงนอน) ยาแก้แพ้-แก้คัน-ลดน้ำมูก | ( It May Cause Drowsiness ) Antihistamine-Allergy-Runny Nose | missing |
| 237 | 51018060124004 | Bilaxten TABLET (20 mg) | 1 | ยาแก้แพ้-ลดน้ำมูก-แก้คัน, (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | For Allergy-running Nose-itching, (Take 1 hour before meals or 2 hours after meals) | missing |
| 238 | 51018060124006 | Bilaxten ODT (10 mg) | 1 | ยาแก้แพ้-ลดน้ำมูก-แก้คัน, (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | For Allergy-running Nose-itching, (Take 1 hour before meals or 2 hours after meals) | missing |
| 239 | 51019010201001 | Zylet Ophthalmic Suspension(5 Ml) | 1 | (เขย่าขวดก่อนใช้ยา) ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | (Shake Well Before Use)(Do Not Use After Opening 1 Month) | missing |
| 240 | 51019010301009 | Tobradex Eye Drops | 3 | (เขย่าขวดก่อนใช้ยา) ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | (Shake Well Before Use)(Do Not Use After Opening 1 Month) | missing |
| 241 | 51019010301012 | Maxitrol Eye Oint | 1 | ป้ายยาที่ถุงเยื่อบุตาล่างตามแพทย์สั่ง ห้ามปลายหลอดสัมผัสดวงตา | Apply inside lower eyelid as prescribed; keep tube tip from touching the eye. | missing |
| 242 | 51019010301013 | Tobradex Eye Oint(ยานอกบัญชี) | 1 | ป้ายยาที่ถุงเยื่อบุตาล่างตามแพทย์สั่ง ห้ามปลายหลอดสัมผัสดวงตา | Apply inside lower eyelid as prescribed; keep tube tip from touching the eye. | missing |
| 243 | 51019010504003 | Xalacom Eye Drops | 1 | เก็บไว้ในตู้เย็น (ยาใช้ภายนอก),หลังเปิดใช้ภายใน 4 สัปดาห์ | Kept in a Refrigerator (For external use only),Do Not Use After Opening 4 weeks) | missing |
| 244 | 51019011101003 | Accusol 35 (Bag)(ยานอกบัญชี) | 1 | ใช้โดยบุคลากรทางการแพทย์/ตามวิธีที่ได้รับการฝึกเท่านั้น | Use only by healthcare staff or exactly as professionally trained. | missing |
| 245 | 51019011201002 | Lucentis Inj (10 Mg/Ml) (0.23Ml) Vial(ยานอกบัญชี) | 1 | Lucentis (3 mg/0.3 mL) Injection@ | Lucentis (3 mg/0.3 mL) Injection@ | missing |
| 246 | 51019011201018 | Vabysmo (6mg/0.05mL) Inj(ยานอกบัญชี) | 1 | รักษาภาวะจอประสาทตาเสื่อม; ยาแช่เย็น | Store in a refrigerator (2 °C - 8 °C). Do not freeze | missing |
| 247 | 51019012401004 | Systane Ultra Eye Drops (10 Ml) | 1 | ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | DO NOT USE AFTER OPENING 1 MONTH | missing |
| 248 | 51019012401028 | Genteal 0.3% Eye Gel 10 Gm(ยานอกบัญชี) | 1 | ป้ายยาตาตามแพทย์สั่ง ห้ามปลายหลอดสัมผัสดวงตา | Apply to the eye as prescribed; keep tube tip from touching the eye. | missing |
| 249 | 51019012401030 | Vidisic Eye Gel 10 Gm | 1 | ป้ายยาตาตามแพทย์สั่ง ห้ามปลายหลอดสัมผัสดวงตา | Apply to the eye as prescribed; keep tube tip from touching the eye. | missing |
| 250 | 51019020403003 | Ear wax ED 15 mL | 1 | หยอดหูตามแพทย์สั่ง อุ่นขวดในมือก่อนใช้ ห้ามปลายหลอดสัมผัสหู | Use as prescribed; warm bottle in hand and keep dropper tip from touching ear. | missing |
| 251 | 51019020403005 | Olive Oil (Ml) | 1 | หยอดหูตามคำแนะนำ ปล่อยให้อยู่ในหูสักครู่ แล้วเช็ดส่วนเกิน | Use in the ear as directed; let it sit briefly, then wipe excess. | missing |
| 252 | 51022030103005 | Exjade 250 Mg Disp Tab(ยานอกบัญชี) | 1 | (ก่อนอาหารอย่างน้อย 30 นาที, ละลายในน้ำหรือน้ำส้ม 1 แก้ว),ห้ามเคี้ยวหรือกลืนเม็ดยา | Take at least 30 mins. before meal,Mix a glass of water or orange juice, Do not chew or swallow the tab | missing |
| 253 | 51022030105001 | Fosrenol Tablet (500 Mg) (ยานอกบัญชี) | 1 | เคี้ยวให้ละเอียดพร้อมหรือทันทีหลังอาหาร | Chew completely with or immediately after meals. | missing |
| 254 | 51022030105002 | Kalimate 5 Gm Powder | 1 | 1 ซองละลายน้ำ 1 แก้ว ก่อนรับประทาน | Disslove 1 pack in a glass of water before use | missing |
| 255 | 51022040306003 | Tuberculin Test (Ppd Test) Vial | 1 | 1 dose = 0.1 ml | 1 dose = 0.1 ml | missing |
| 256 | 51022040306003 | Tuberculin Test (Ppd Test) Vial | 2 | เก็บในตู้เย็น, ควรใช้ภายใน 24 ชั่วโมงหลังจากเปิดใช้ครั้งแรก | Kept in a Refrigerator,  Use Within 24 Hours After First Opening | missing |
| 257 | 51022040312064 | Allerg Whole Wheat 1:20w/v 5 mL (mL) | 1 | ใช้ทดสอบภูมิแพ้โดยบุคลากรทางการแพทย์เท่านั้น | For allergy testing by healthcare professionals only. | missing |
| 258 | 51022040324024 | Acarizax Oral Lyophilisate TABLET (ยานอกบัญชี) | 1 | อมในปากนาน 1 นาที และงดดื่มน้ำหรือรับประทานอาหาร 5 นาที หลังทานยา | Do not swallow for 1 minute. Do not eat or drink for at least 5 minutes. | missing |
| 259 | 51022040324050 | Whole wheat 1:20 w/v (5 mL) | 1 | ใช้ทดสอบภูมิแพ้โดยบุคลากรทางการแพทย์เท่านั้น | For allergy testing by healthcare professionals only. | missing |
| 260 | 51022060000001 | Hi-Q Pepti 1 POWDER 400 g | 1 | 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 261 | 51022060301061 | Enfalac A+ Lactofree Care POWDER 380 g | 1 | 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 262 | 51022060402023 | Nestle Isocal POWDER 850 ( ยานอกบัญชี ) | 1 | ผสมตามแพทย์สั่ง | As Directed | missing |
| 263 | 51022060402025 | Neo Mune Vanilla POWDER 400 g (ยานอกบัญชี) | 1 | ผสมตามแพทย์สั่ง | As Directed | missing |
| 264 | 51022060402026 | Pan Enteral POWDER 400 g(ยานอกบัญชี) | 1 | Ensure Powder | Ensure Powder | missing |
| 265 | 51022060402048 | Nepro HP Vanilla LIQUID 237 mL(ยานอกบัญชี) | 1 | (เขย่ากระป๋องก่อนรับประทาน) | (Shake Well Before Use) | missing |
| 266 | 51022060402056 | Prosure Vanila LIQUID 220 mL(ยานอกบัญชี) | 1 | (เขย่ากระป๋องก่อนรับประทาน) | (Shake Well Before Use) | missing |
| 267 | 51022060402062 | Ensure POP Vanilla POWDER 400 g | 1 | 6 ช้อนตวงปาดผสมน้ำ 195 ซีซี | 6 Scoops To Each 195 cc. Of Water | missing |
| 268 | 51022060402063 | Nestle Peptamen Peptide POWDER 400 g(ยานอกบัญชี) | 1 | 6 ช้อนตวงปาดผสมน้ำ 210 ซีซี | 6 Scoops To 210 cc. Of Water | missing |
| 269 | 51022060402094 | Ensure GOLD AVP Vanilla POWDER 380 g(ยานอกบัญชี) | 1 | อาหารทางการแพทย์ (ใช้ภายใต้คำแนะนำของแพทย์) | — | missing |
| 270 | 51022060404004 | Ketosteril TABLET(ยานอกบัญชี) | 1 | รับประทานพร้อมอาหาร กลืนทั้งเม็ด ตามแพทย์สั่ง | Take with meals; swallow whole as prescribed. | missing |
| 271 | 51022060406005 | Nutricia Neocate LCP POWDER 400 g  (ยานอกบัญชี) | 1 | 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 272 | 51022060406056 | Hi-Q Pepti Gastro 1 POWDER 400 g | 1 | 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 273 | 51022060406061 | Hi-Q SG Plus C Synbio Plus 1 POWD 600 g | 1 | 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 274 | 51022060406084 | SI Carb Drink POWDER 50 g | 1 | 1 ซองละลายน้ำสะอาด 400 mL เขย่าจนผงยาละลายหมด ดื่มตามแพทย์สั่ง หลังผสมแล้วเก็บได้ 24 ชั่วโมง | Dissolve 1 sachet with 400 ml of water.  After Dissolved, Use Within 24 Hours | missing |
| 275 | 51022060406087 | Milnutri Sure POWDER 550 g | 1 | ผลิตภัณฑ์นม; 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 276 | 51022060406089 | Vital Peptide 1.5 kcal Vanila LIQ 200 mL(ยานอกบัญชี) | 1 | อาหารทางการแพทย์ (ใช้ภายใต้คำแนะนำของแพทย์) | — | missing |
| 277 | 51022060406094 | S-26 Gold Pro-C POWDER 550 g | 1 | ผลิตภัณฑ์นม 1 ช้อนตวงปาดผสมน้ำ 30 ซีซี (1 ออนซ์) | 1 Scoop To Each 30 cc. Of Water | missing |
| 278 | 51022080104001 | Lipiodol Ultra Fluide 10 Ml(ยานอกบัญชี) | 1 | ห้ามใช้ในผู้ที่แพ้ไอโอดีนหรือมีภาวะต่อมไทรอยด์เป็นพิษ | — | missing |
| 279 | 51050000000036 | Glutathione Inj (600 Mg/4Ml) Vial | 1 | อาจมีอาการหน้าแดงระหว่างบริหารยา (Flushing) | Flushing | missing |
| 280 | 51050000000043 | L-Carnitine Inj (1 G/5 Ml) Vial | 1 | ผลิตภัณฑ์เสริมอาหาร เก็บที่อุณหภูมิห้อง (กันแสง) | Dietary supplements, Store below 25°C, Protect from light. | missing |
| 281 | 51050000000181 | BWC Cardi Gevity Soft GEL (30'S) | 1 | วิตามินบำรุงหัวใจและหลอดเลือด | Dietary supplement product | missing |
| 282 | 51050000000184 | BWC Liv Gevity TABLET (30'S) | 1 | วิตามินบำรุงสุขภาพตับ ช่วยขับสารพิษและสารอนุมูลอิสระออกจากร่างกาย | Dietary supplement product | missing |
| 283 | 51050000000186 | BWC App Fast SACHET 15 g (10'S) | 1 | โปรตีนพืชสกัดจากพืช | Dietary supplement product | missing |
| 284 | 51050000000186 | BWC App Fast SACHET 15 g (10'S) | 2 | 1 ซอง ละลายน้ำ 150 มิลลิลิตร | 1 ซอง ละลายน้ำ 150 มิลลิลิตร | missing |
| 285 | 51050000000217 | Ozzoproplus Calcium+Protein Jelly (10'Sach.)(ยานอกบัญชี) | 1 | รับประทานตามฉลากหรือคำแนะนำด้านโภชนาการ | Take as labeled or as advised by a dietitian. | missing |
| 286 | 51051000000001 | Flemomile Mouth SPRAY 10 mL | 1 | ใช้ในช่องปากตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use in the mouth as prescribed; wash hands before and after use. | missing |
| 287 | 51051001120004 | Dehec-Z (Dietary Supplement Product) (60 mL) | 1 | เขย่าขวดถ้าระบุ ตวงด้วยอุปกรณ์ตวงยา และใช้ตามฉลาก/แพทย์สั่ง | Shake if labeled; measure with a dosing device and use as directed. | missing |
| 288 | 51051003010006 | BWC Collagen Type II 360 mg CAP (30'S) | 1 | ผลิตภัณฑ์เสริมอาหาร | Dietary supplement product | missing |
| 289 | 51051018010002 | Bromphen/Phenylephrine (4/10mg) SYRUP 60mL | 1 | (รับประทานยานี้แล้วอาจง่วงนอน) (เขย่าขวดก่อนรับประทานยา), ยาแก้คัดจมูก-ลดน้ำมูก | (May Cause Drowsiness) (Shake Well Before Use), For Running Nose | missing |
| 290 | 51090000000017 | Tablet Cutter With Logo | 1 | อุปกรณ์ตัดเม็ดยา ใช้เมื่อเภสัชกรหรือแพทย์แนะนำให้แบ่งเม็ด | Tablet-cutting device; split tablets only when advised. | missing |
| 291 | 51101500000002 | Benzathin Penicillin  1.2Mu Inj  (ยานอกบัญชี) | 1 | Deep IM only (Dilute 1.2 mIU/SWFI 3.6 mL),ใช้สารละลายหลังผสมทันที | Deep IM only (Dilute 1.2 mIU/SWFI 3.6 mL),ใช้สารละลายหลังผสมทันที | missing |
| 292 | 51101504000001 | Clindamycin 300 mg CAPSULE | 1 | ยาฆ่าเชื้อ (รับประทานติดต่อกันจนหมด) | Antibiotic (Take Until Finished) | missing |
| 293 | 51101504000004 | Dalacin-C 300 Mg Cap | 1 | ยาฆ่าเชื้อ (รับประทานติดต่อกันจนหมด) | Antibiotic (Take Until Finished) | missing |
| 294 | 51101504000012 | Clindamycin 600 mg/4 mL INJ Vial | 1 | Dilution-NSSorD5W 50 ml (if 900 mg/100ml NSS),Max conc.12mg/ml stability 2-8C 7 days Rate&lt;30mg/min, เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Dilution-NSSorD5W 50 ml (if 900 mg/100ml NSS),Max conc.12mg/ml stability 2-8C 7 days Rate&lt;30mg/min, Kept in a Refrigerator (Not freeze) | missing |
| 295 | 51101509000003 | Tetracycline 250 Mg Cap | 2 | ดื่มน้ำเต็มแก้ว ไม่นอนราบอย่างน้อย 30 นาที และใช้ยาให้ครบตามแพทย์สั่ง | Take with a full glass of water; stay upright 30 min; complete as prescribed. | missing |
| 296 | 51101511000003 | Moxcillin  500 Mg  Cap | 1 | (ทานยาติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take Until Finished) Antibiotic | missing |
| 297 | 51101511000007 | Amoxicillin 250mg/5mL Dry SYRUP 60 mL | 3 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อ เก็บในตู้เย็นหลังผสมได้ 14 วัน | (Take Until Finished)  Antibiotic Kept in refrigerator after mixing 14 days | missing |
| 298 | 51101518000011 | Ofloxacin 0.3% EAR DROP 5 mL | 1 | หยอดหูตามแพทย์สั่ง อุ่นขวดในมือก่อนใช้ ห้ามปลายหลอดสัมผัสหู | Use as prescribed; warm bottle in hand and keep dropper tip from touching ear. | missing |
| 299 | 51101522000004 | Klacid 500 Mg Tab | 1 | ยาปฏิชีวนะ รับประทานตามแพทย์สั่งจนหมด | Antibiotic (Take Until Finished) | missing |
| 300 | 51101522000005 | Klacid Mr 500 Mg Tab | 1 | ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยายาปฏิชีวนะ ทานติดต่อกันจนหมด | Do Not Chew or Crush (Take Until Finished) Antibiotic | missing |
| 301 | 51101522000006 | Klacid Ped (125Mg/5Ml) Susp 60Ml | 1 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อ,เมื่อผสมแล้ว: เก็บไว้ที่อุณหภูมิห้องได้ 14 วัน | (Take Until Finished) Antibiotic,After Mixing: Store In Room Temp.Within 14 Days | missing |
| 302 | 51101525000008 | Benzac Ac  2.5% Gel (Gm) | 1 | ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดใช้แล้ว (ยาใช้ภายนอก ห้ามรับประทาน) | Do Not Use After Opening 1 Month (For external use only) | missing |
| 303 | 51101526000002 | Colistin 150 mg INJ Vial (ยานอกบัญชี) | 1 | Max conc. 1 MU/ 3 mL (1 MU = 33.33 mg) | Max conc. 1 MU/ 3 mL (1 MU = 33.33 mg) | missing |
| 304 | 51101536000002 | Avelox 400 Mg Tab | 1 | (ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ,ธาตุเหล็ก)ยาฆ่าเชื้อ | (Take Till Finished do not take with milk antacid calcium iron compound),  Antibiotic | missing |
| 305 | 51101538000003 | Levofloxacin 500 mg TABLET | 1 | ยาฆ่าเชื้อ(ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ) | (Take Till Finished do not take with milk antacid calcium iron compound) ,  Antibiotic | missing |
| 306 | 51101538000004 | Cravit 500 Mg Tab | 1 | ยาฆ่าเชื้อ(ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ) | (Take Till Finished do not take with milk antacid calcium iron compound) ,  Antibiotic | missing |
| 307 | 51101538000009 | Levofloxacin 750 mg/150 mL INF Vial | 1 | IV drip over 90 mins | IV drip over 90 mins | missing |
| 308 | 51101538000013 | Cravit Tablet (750 Mg) @ | 1 | ยาฆ่าเชื้อ(ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ) | (Take Till Finished do not take with milk antacid calcium iron compound) , Antibiotic | missing |
| 309 | 51101542000003 | Ciprofloxacin 500 mg TABLET | 1 | ยาฆ่าเชื้อ ,(ทานจนหมด ไม่ทานพร้อมนม-แคลเซียม-ยาเคลือบกระเพาะ) | (Take Till Finished do not take with milk-antacid-calcium-iron compound), Antibiotic | missing |
| 310 | 51101549000001 | Zyvox 600 Mg Tab(ยานอกบัญชี) | 1 | (ทานยาติดต่อกันทุกวันจนหมด), ยาฆ่าเชื้อ | (Take Until Finished), Antibiotic | missing |
| 311 | 51101550000004 | Keflex 500 Mg Cap | 1 | ยาฆ่าเชื้อ (รับประทานติดต่อกันจนยาหมด) | Antibiotic (Take Until Finished) | missing |
| 312 | 51101550000007 | Keflex (125 Mg/5 Ml) Susp 60Ml | 1 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อ เก็บในตู้เย็นหลังจากผสมได้ 14 วันที่อุณหภูมิ4-8 C | (Take Until Finished)  AntibioticKept in refrigerator after mixing 14 days at temp 4-8 C | missing |
| 313 | 51101551000004 | Rocephin Iv (1 Gm) Inj | 4 | Reconstitution-SWFI (diluent in pakage) stability 25C 24 hrs, Dilution-NSS 100 ml stability 2-8C 7 days IV infuse 30-60 mins, ห้ามผสมในสารละลายที่มี calcium เป็นส่วนประกอบ | Reconstitution-SWFI (diluent in pakage) stability 25C 24hrs,Dilution-NSS 50 ml stability 2-8C 7days IVinfuse30-60 mins | missing |
| 314 | 51101552000002 | Ceftazidime (Cef-4) 1 g INJ Vial | 3 | Reconstitution-SWFI 5 ml stability 2-8C 12hrs,Dilution-NSS  50 ml stability 2-8C 2 days IV infuse15-30min | Reconstitution-SWFI 5 ml stability 2-8C 12hrs,Dilution-NSS  50 ml stability 2-8C 2 days IV infuse15-30min | missing |
| 315 | 51101554000001 | Dicloxacillin 250 mg CAPSULE | 1 | (ก่อนอาหาร 1 ชั่วโมง, ทานติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take 1 Hour Before Meal ,Take Until Finished) Antibiotic | missing |
| 316 | 51101554000002 | Dicloxacillin 500 mg CAPSULE | 1 | ( ก่อนอาหาร 1 ชั่วโมง ,ทานติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take 1 Hour Before Meal ,Take Until Finished) Antibiotic | missing |
| 317 | 51101557000002 | Doxycycline 100 mg CAPSULE | 1 | ดื่มน้ำเต็มแก้ว ไม่นอนราบอย่างน้อย 30 นาที และใช้ยาให้ครบตามแพทย์สั่ง | Take with a full glass of water; stay upright 30 min; complete as prescribed. | missing |
| 318 | 51101572000001 | Azithromycin 250 mg CAPSULE | 2 | (ก่อนอาหาร 1 ชั่วโมง  ทานติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take 1 Hour Before Meal  Take Until Finished) Antibiotic | missing |
| 319 | 51101572000003 | Zithromax (200Mg/5Ml) Susp 15Ml | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันจนหมด, ก่อนอาหาร 1 ชั่วโมง, เก็บที่อุณหภูมิห้องหลังผสมอยู่ได้ 10 วัน) | Antibiotic (Take 1 Hour Before Meal and Take Until Finished), kept  in room temperature after mixing  10  days | missing |
| 320 | 51101572000010 | Azithromycin 200mg/5mL SUSP (15 mL) | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันจนหมด, ก่อนอาหาร 1 ชั่วโมง, เก็บที่อุณหภูมิห้องหลังผสมอยู่ได้ 10 วัน) | Antibiotic (Take 1 Hour Before Meal and Take Until Finished), kept in room temperature after mixing 10 days | missing |
| 321 | 51101572000011 | Zithromax TABLET (250 mg) | 1 | (ก่อนอาหาร 1 ชั่วโมง ทานติดต่อกันทุกวันจนยาหมด) ยาฆ่าเชื้อ | (Take 1 Hour Before Meal Take Until Finished) Antibiotic | missing |
| 322 | 51101573000011 | Cefuroxime 750 mg INJ Vial | 1 | IV inj over 3-5 mins, IV infusion 15-30 mins, deep IM injection | IV inj over 3-5 mins, IV infusion 15-30 mins, deep IM injection | missing |
| 323 | 51101577000001 | Cefdinir 100 mg CAPSULE | 1 | ยาฆ่าเชื้อ ไม่กินพร้อมธาตุเหล็ก-นม-แคลเซียม-ยาเคลือบกระเพาะ,รับประทานติดต่อกันจนยาหมด | (Take Till Finished don't take with milk antacid calcium iron compound) Antibiotic | missing |
| 324 | 51101577000003 | Cefdinir 125 mg/5 mL SUSP 30 mL | 1 | ยาฆ่าเชื้อ ไม่กินพร้อมธาตุเหล็ก-นม-แคลเซียม-ยาเคลือบกระเพาะ,รับประทานติดต่อกันจนยาหมด | (Take Till Finished don't take with milk antacid calcium iron compound) Antibiotic | missing |
| 325 | 51101583000001 | Meiact 100 Mg Tab(ยานอกบัญชี) | 1 | รับประทานยาให้หมด ยาปฏิชีวนะ | Take until finished antibiotic | missing |
| 326 | 51101583000002 | Meiact Fine Granules 0.5 Gm | 1 | ยาฆ่าเชื้อ รับประทานติดต่อกันจนหมด (เทใส่ปาก,หรือผสมน้ำ5-10มิลลิลิตรแล้วทานทันที) | Antibiotic, Take until finished (put powder into mouth, or mix with water 5-10 mL and use immediately do not store the mix) | missing |
| 327 | 51101583000003 | Meiact Tablet (200 mg) | 1 | ยาฆ่าเชื้อ (ทานติดต่อกันจนยาหมด) | Antibiotic (Take until finished) | missing |
| 328 | 51101584000009 | Gentamicin INJ (80 mg/2mL) Vial | 2 | Dilution-80 mg/NSS 100 ml (240 mg/NSS 250 ml),stability 2-8C 7days Max conc.1 mg/mL IV infusion&gt;30mins. | Dilution-80 mg/NSS 100 ml (240 mg/NSS 250 ml),stability 2-8C 7days Max conc.1 mg/mL IV infusion&gt;30mins. | missing |
| 329 | 51101597000001 | Mupirocin 2% OINT 5 g | 1 | ( ยาใชัภายนอก ห้ามรับประทาน ) | (For External Use Only) | missing |
| 330 | 51101599000002 | Cefspan 100 Mg Cap  (ยานอกบัญชี) | 1 | ยาปฏิชีวนะ รับประทานตามแพทย์สั่งจนหมด | (Take Until Finished)  Antibiotic | missing |
| 331 | 51101599000005 | Cefspan (100 Mg/5Ml) Sus 30 Ml | 1 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อ ,หลังผสมแล้วเก็บในตู้เย็น (2-8 องศา) ได้ 14 วัน | (Take Until Finished)  Antibiotic , kept in Refrigerator after mixing 14 days | missing |
| 332 | 51101603000001 | Metronidazole 200 mg TABLET | 1 | ยาฆ่าเชื้อ (ทานจนหมด, ทานหลังอาหารทันที  **หลีกเลี่ยงการดื่มแอลกอฮอร์ขณะทานยา**) | Antiamoebic (Take Until Finished, Do not take with alcohol) | missing |
| 333 | 51101603000004 | Metronidazole 400 mg TABLET | 1 | (ทานจนหมด,ทานหลังอาหารทันที หลีกเลี่ยงไม่ดื่มแอลกอฮอร์ขณะทานยานี้) | (Take Until Finished, Do not drink alcoholic beverage during treatment period)Antiamoebic | missing |
| 334 | 51101603000010 | Metronidazole  Suspension (200 Mg/5 Ml)(ยานอกบัญชี) | 1 | ใช้ยาให้ครบ; งดแอลกอฮอล์ระหว่างใช้ยาและอย่างน้อย 3 วันหลังหยุดยา | Complete as prescribed; avoid alcohol during treatment and for at least 3 days after. | missing |
| 335 | 51101603000013 | Metronidazole 500 mg/100 mL INF Bot | 1 | ใช้ยาให้ครบ; งดแอลกอฮอล์ระหว่างใช้ยาและอย่างน้อย 3 วันหลังหยุดยา | Complete as prescribed; avoid alcohol during treatment and for at least 3 days after. | missing |
| 336 | 51101611000004 | Meronem 1 Gm Inj | 3 | Reconstitution-SWFI 5 ml stability 2-8C 12hrs,Dilution-NSS  50 ml stability 2-8C 2 days IV infuse15-30min | Reconstitution-SWFI 5 ml stability 2-8C 12hrs,Dilution-NSS  50 ml stability 2-8C 2 days IV infuse15-30min | missing |
| 337 | 51101617000003 | Tinidazole Tablet (500 Mg)(ยานอกบัญชี) | 1 | ใช้ยาให้ครบ; งดแอลกอฮอล์ระหว่างใช้ยาและอย่างน้อย 3 วันหลังหยุดยา | Complete as prescribed; avoid alcohol during treatment and for at least 3 days after. | missing |
| 338 | 51101701000001 | Albendazole 200 mg TABLET | 1 | (ทานหลังอาหารทันที, ทานติดต่อกันจนหมด)ยาถ่ายพยาธิ | (Take after meal immediately, Take until finished)Antihelmintic | missing |
| 339 | 51101705000001 | Praziquantel 600 Mg Tab(ยานอกบัญชี) | 1 | (ทานหลังอาหารทันที, ห้ามเคี้ยวยา) ยาถ่ายพยาธิ | (Take after meal immediately, Do not chew) Antihelmintic | missing |
| 340 | 51101717000003 | Ivermectin 6 mg TABLET | 1 | รับประทานขณะท้องว่างพร้อมน้ำ ตามแพทย์สั่ง | Take on an empty stomach with water as prescribed. | missing |
| 341 | 51101718000003 | Benzyl Benzoate(25%) Lotion (ยานอกบัญชี) | 2 | ทาทิ้งไว้ 24 ชั่วโมงแล้วล้างออก | Apply and leave for 24 hours, then rinse off. | missing |
| 342 | 51101801000007 | Amphotericin-B For Inj Usp 50 Mg(ยานอกบัญชี) | 2 | ห้ามIV push Reconstitution- SWFI 10 ml stability 2-8C 7 days,Dilution-D5W 500 mlใช้ทันทีหลังผสม (ห้ามผสมกับ NSS LR) | ห้ามIV push Reconstitution- SWFI 10 ml stability 2-8C 7 days,Dilution-D5W 500 mlใช้ทันทีหลังผสม (ห้ามผสมกับ NSS LR) | missing |
| 343 | 51101804000001 | Ciclopirox  Solution (15 Ml)(ยานอกบัญชี) | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) | External use only | missing |
| 344 | 51101804000002 | Loprox Sol 8Ml (ยานอกบัญชี) | 1 | ทาบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply thinly to the affected area; external use only. | missing |
| 345 | 51101805000001 | Clotrimazole 10 mg TROCHE(ยานอกบัญชี) | 1 | อมให้ละลายช้าๆ ในปาก ห้ามเคี้ยวหรือกลืนทั้งเม็ด | Let dissolve slowly in the mouth; do not chew or swallow whole. | missing |
| 346 | 51101805000011 | Clotrimazole 1% POWDER 20 g | 1 | โรยบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area; external use only. | missing |
| 347 | 51101805000013 | Candid 1% EAR DROP 15 mL | 1 | หยอดหูตามแพทย์สั่ง อุ่นขวดในมือก่อนใช้ ห้ามปลายหลอดสัมผัสหู | Use as prescribed; warm bottle in hand and keep dropper tip from touching ear. | missing |
| 348 | 51101810000002 | Sporal 100 Mg Cap | 1 | รับประทานทันทีหลังอาหารมื้อหลัก กลืนทั้งแคปซูล | Take just after a full meal; swallow capsules whole. | missing |
| 349 | 51101812000005 | Daktarin Oral-Gel | 1 | อมเจลไว้ในปากให้นานก่อนกลืน ใช้ตามแพทย์สั่ง | Keep gel in the mouth as long as possible before swallowing. | missing |
| 350 | 51101815000001 | Nystatin Oral Susp 100000 Unit/Ml 12 Ml | 1 | เขย่าขวดก่อนรับประทานยา) ยาฆ่าเชื้อรา แก้ฝ้าขาวในช่องปาก | (Shake Well Before Use)  Anti-fungal | missing |
| 351 | 51101832000003 | Voriconazole TABLET (200 mg)(ยานอกบัญชี) | 1 | ท้องว่าง ก่อนอาหาร1ชม.หรือหลังอาหารอย่างน้อย1ชม. | Take on an empty stomach, at least 1 h before or after food. | missing |
| 352 | 51101832000005 | Voriconazole TABLET (200 mg) (30'S) | 1 | (ทานติดต่อกันทุกวันจนหมด , ทานก่อนหรือหลังอาหาร 1 ชม.) ยาฆ่าเชื้อรา | (Take Until Finished , Take 1 hour before or after meals) Antifungal | missing |
| 353 | 51101837000001 | Loceryl  Nail Lacquer 5% (2.5 Ml) (ยานอกบัญชี) | 1 | หลีกเลี่ยงการถูกหรือสัมผัสดวงตา หู และเเยื่อบุผิว ( ยาใช้ภายนอก ห้ามรับประทาน ) | Avoid contact of the lacquer with eyes, ears and mucous membranes (External use only) | missing |
| 354 | 51101912000002 | Plaquenil 200 Mg Tab | 1 | รับประทานพร้อมอาหารหรือนม เพื่อลดอาการระคายท้อง | Take with food or milk to reduce stomach upset. | missing |
| 355 | 51102002000001 | Ethambutol TABLET (400 mg) | 1 | หากใช้ยานี้แล้วเกิดความผิดปกติในการมองเห็น,ให้หยุดยาและพบแพทย์ทันที | ( Monitor Visual Function Before And During Therapy ) | missing |
| 356 | 51102003000001 | Isoniazid (INH) 100 mg TABLET | 1 | (ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้),(ไม่ทานพร้อมอาหารที่มี tyramine สูง เช่น เนย ไส้กรอก ถั่วเหลือง ถั่วลิสง เต้าหู้ กล้วย | (Do not drink alcoholic beverage during treatment period),(Do not take with food high content of tyramine (butter-sausag | missing |
| 357 | 51102005000002 | Rifampicin 450 mg TABLET | 1 | (อาจทำให้ปัสสาวะมีสีส้มแดง,ทานจนหมด)(ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | (Reddish coloured urine may occur)(Take untill finished)(Take 1 hour before meals or 2 hours after meals) | missing |
| 358 | 51102005000003 | Rifampicin 600 mg TABLET | 1 | (อาจทำให้ปัสสาวะมีสีส้มแดง,ทานจนหมด)(ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | (Reddish coloured urine may occur)(Take untill finished)(Take 1 hour before meals or 2 hours after meals) | missing |
| 359 | 51102102000001 | Dapsone TABLET (100 mg) | 1 | (รับประทานยานี้ติดต่อกันทุกวันจนหมด) | (Take Until Finished) | missing |
| 360 | 51102211000001 | Xatral Xl 10 Mg Tab | 1 | ห้ามหักแบ่ง หรือบดเคี้ยวเม็ดยา | Do not Crush, Cut, Chew, or Divide. | missing |
| 361 | 51102301000023 | Acyclovir Suspension (200mg/5ml)(60 ml) | 1 | ยาฆ่าเชื้อไวรัส | Antiviral | missing |
| 362 | 51102310000001 | Lamivudine 150 mg TABLET | 1 | (ทานยาติดต่อกันจนยาหมด)  ยาฆ่าเชื้อไวรัส | (Take Until Finished)  Antiviral | missing |
| 363 | 51102310000004 | Zeffix 100 Mg Tab(ยานอกบัญชี) | 1 | (ทานยาติดต่อกันจนยาหมด)  ยาฆ่าเชื้อไวรัส | (Take Until Finished)  Antiviral | missing |
| 364 | 51102338000001 | Gpo-A-Flu 30 mg CAPSULE | 1 | ทานติดต่อกันจนยาหมด ยาต้านไวรัส | Take until finish  Antiviral drug | missing |
| 365 | 51102338000002 | Gpo-A-Flu 45 mg CAPSULE | 1 | ทานติดต่อกันจนยาหมด ยาต้านไวรัส | take until finish  Antiviral drug | missing |
| 366 | 51102338000003 | Gpo-A-Flu 75 mg CAPSULE | 1 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อไวรัส | (Take Until Finished) Antiviral | missing |
| 367 | 51102338000004 | Tamiflu 75 Mg Cap | 1 | (ทานติดต่อกันจนหมด) ยาฆ่าเชื้อไวรัส | (Take Until Finished) Antiviral | missing |
| 368 | 51102338000022 | Tamiflu SUSPENSION (6mg/mL) (65mL) | 1 | (ยาฆ่าเชื้อไวรัส) เมื่อผสมแล้ว: ควรเก็บไว้ในตู้เย็นที่ 2-8 องศาเซลเซียสอยู่ได้ 17 วัน, หรือที่อุณหภูมิห้อง อยู่ได้ 10 วัน | (Antiviral) After Mixing: Store In Refrigerator 17 Days At Temp. 2-8 C, or 10 Days In Room Temp. | missing |
| 369 | 51102345000003 | Aluvia Tablet (100/25 Mg)(ยานอกบัญชี) | 1 | รับประทานติดต่อกันจนยาหมด | Take untill finish | missing |
| 370 | 51102345000012 | Lopinavir/Ritonavir 80/20mg per mL(60mL)(ยานอกบัญชี) | 1 | ตวงด้วยอุปกรณ์ตวงยา รับประทานพร้อมอาหารตามแพทย์สั่ง | Measure with a dosing device; take with food as prescribed. | missing |
| 371 | 51102706000006 | Acetic Acid (Glacial) Solution | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรเท่านั้น ห้ามใช้โดยตรง | For professional compounding/clinical use only; never use undiluted. | missing |
| 372 | 51102707000014 | Handi-C Hand Rub Solution 450 Ml | 1 | หลังจากเปิดใช้ มีอายุ 60 วัน | Do not use longer than 60 days after first opening | missing |
| 373 | 51102707000055 | Chlorhexidine 4% SCRUB (mL) | 1 | 1(ยาใช้ภายนอก ห้ามรับประทาน) หลังจากเปิดใช้ มีอายุ 7 วัน | 1(For External Use Only) Do not use longer than 7 days after first opening | missing |
| 374 | 51102707000072 | Betadine Gargle Mouthwash (30 mL) | 1 | กลั้วคอหรือบ้วนปากตามคำสั่ง ห้ามกลืน | Gargle or rinse as directed; do not swallow. | (not set) |
| 375 | 51102707000073 | Betadine Throat Spray (12 mL) | 1 | พ่นคอตามคำแนะนำ หลีกเลี่ยงการใช้เกินขนาด | Spray into the throat as directed; do not exceed the recommended dose. | missing |
| 376 | 51102707000074 | Betadine Throat Spray (25 mL) | 1 | พ่นคอตามคำแนะนำ หลีกเลี่ยงการใช้เกินขนาด | Spray into the throat as directed; do not exceed the recommended dose. | missing |
| 377 | 51102710000005 | Alcohol 70% Sol (60Ml) | 1 | (ยาใช้ภายนอก ห้ามรับประทาน) มีอายุ 30 วัน หลังจากเปิดใช้ | (For External Use Only) (Do Not Use After Opening 30 days) | missing |
| 378 | 51102710000009 | Alcohol 70% SOLUTION 450 mL | 1 | ใช้ภายนอกเท่านั้น ห้ามรับประทาน และหลีกเลี่ยงเข้าตา | External use only; do not swallow or get in eyes. | missing |
| 379 | 51102712000011 | Albumin 0.03% +Phenol 0.4% In NSS 100 mL | 1 | ใช้สำหรับงานคลินิก/ทดสอบภูมิแพ้โดยบุคลากรทางการแพทย์ | For clinical/allergy-testing use by healthcare professionals. | missing |
| 380 | 51102712000014 | Phenol 0.4% in NSS 100 mL | 1 | ใช้สำหรับงานคลินิก/ทดสอบภูมิแพ้โดยบุคลากรทางการแพทย์ | For clinical/allergy-testing use by healthcare professionals. | missing |
| 381 | 51102713000004 | Betamed SOLUTION 450 mL | 1 | (ยาใช้ภายนอก ห้ามรับประทาน) มีอายุ 28 วัน หลังจากเปิดใช้ | (For External Use Only) (Do Not Use After Opening 28 Days) | missing |
| 382 | 51102713000026 | Povidone Iodine SCRUB 7.5% (1000 mL) | 1 | 1(ยาใช้ภายนอก ห้ามรับประทาน) หลังจากเปิดใช้ มีอายุ 90 วัน | 1(For External Use Only) Do not use longer than 90 days after first opening | missing |
| 383 | 51102714000001 | NSS 0.9% (P) Irrigate 1000mL(Square BOT) | 1 | ใช้สำหรับชะล้างตามคำแนะนำ ห้ามใช้ฉีดเข้าหลอดเลือด | For irrigation as directed; do not use for IV injection. | missing |
| 384 | 51102714000004 | NSS 0.9 % K-K With Dropper 100 mL | 1 | ใช้ตามตำแหน่งและขนาดที่แพทย์สั่ง ห้ามให้ปลายหลอดสัมผัสผิว | Use at the prescribed site/dose; keep dropper tip from touching surfaces. | missing |
| 385 | 51102714000023 | Unison ENEMA 10 mL | 1 | ใช้ทางทวารหนักตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use rectally as prescribed; wash hands before and after use. | missing |
| 386 | 51102714000026 | NSS 0.9 % K-K With Dropper 1000 mL | 1 | ใช้ตามตำแหน่งและขนาดที่แพทย์สั่ง ห้ามให้ปลายหลอดสัมผัสผิว | Use at the prescribed site/dose; keep dropper tip from touching surfaces. | missing |
| 387 | 51102714000027 | Saline Eye (K-K) Solution | 1 | ใช้ล้างตาตามคำแนะนำ ระวังปลายภาชนะสัมผัสดวงตา | Use for eye rinsing as directed; keep container tip from touching the eye. | missing |
| 388 | 51102714000028 | Iliadin Saline(Nasal Saline) SPRAY(30mL) | 1 | พ่นจมูกตามต้องการ/ตามฉลาก หลีกเลี่ยงให้ปลายพ่นสัมผัสจมูก | Spray into nose as directed; keep nozzle from touching the nose. | missing |
| 389 | 51102714000029 | Sodium Chloride 3% (5 mL) | 1 | ใช้ตามวิธีที่แพทย์หรือเภสัชกรกำหนด โปรดตรวจสอบเส้นทางใช้ | Use only as directed; verify the intended route before use. | missing |
| 390 | 51102714000034 | NSS 0.9% (P) Irrigate 1000 mL | 1 | ใช้สำหรับชะล้างตามคำแนะนำ ห้ามใช้ฉีดเข้าหลอดเลือด | For irrigation as directed; do not use for IV injection. | missing |
| 391 | 51102718000005 | Silver Nitrate Stick | 1 | ยาใช้ภายนอก ห้ามรับประทาน | For external use only | missing |
| 392 | 51111507000001 | Endoxan 50 Mg Tab&gt;&lt; | 1 | D | D | missing |
| 393 | 51111512000001 | Alkeran 2 Mg Tab(ยานอกบัญชี) | 1 | ยารักษาโรคมะเร็ง (ห้ามหัก/แบ่ง/บด เม็ดยา เก็บยาที่อุณหภูมิ 2-8 C) | Cancer medications (may cause nausea, vomiting, diarrhea, hair loss) | missing |
| 394 | 51111512000001 | Alkeran 2 Mg Tab(ยานอกบัญชี) | 2 | Chemotherapy (Cytotoxic) | Chemotherapy (Cytotoxic) | missing |
| 395 | 51111610000001 | Methotrexate 2.5 mg TABLET | 2 | X (ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้)(ควรทานก่อนอาหาร 1 ชม., หรือ หลังอาหาร 2 ชม.) | X -(Do not drink alcoholic beverage during treatment period),(Take 1 hour before meals or 2 hours after meals) | missing |
| 396 | 51111616000002 | Xeloda 500 Mg Tab &gt;&lt; (ยานอกบัญชี) | 2 | ยาเคมีบำบัด | Cytotoxic drug | (not set) |
| 397 | 51111616000003 | Capecitabine 500 mg TABLET(ยานอกบัญชี) | 1 | กินภายใน 30 นาทีหลังอาหาร; หากท้องเสียมากหรือมือเท้าแดงเจ็บ ให้ติดต่อโรงพยาบาล | Take within 30 min after food; report severe diarrhea or painful red hands/feet. | missing |
| 398 | 51111617000005 | Gemcitabine Inj (1.4 G) Vial | 1 | CYTOTOXIC | CYTOTOXIC | missing |
| 399 | 51111704000004 | Mitomycin 10 mg INJ Vial(ยานอกบัญชี) | 1 | High alert Medication | High alert Medication | missing |
| 400 | 51111723000003 | Enantone L.P. (11.25 Mg) Inj(ยานอกบัญชี) | 1 | Enantone L.P (**11.25 mg) Injection* | Enantone L.P (**11.25 mg) Injection* | missing |
| 401 | 51111800000002 | Nubeqa 300 mg TABLET (112'S) | 1 | รับประทานพร้อมอาหาร กลืนทั้งเม็ด | Take with food; swallow tablets whole. | missing |
| 402 | 51111802000002 | Bicalutamide Tablet (50 Mg)(ยานอกบัญชี) | 1 | ยารักษามะเร็งต่อมลูกหมาก, รับประทานยาตามแพทย์สั่งอย่างเคร่งครัด | Medications for prostate cancer, Take medication strictly as prescribed by doctor | missing |
| 403 | 51111802000003 | Casodex 150 Mg Tab(ยานอกบัญชี) | 2 | ยารักษามะเร็งต่อมลูกหมาก, รับประทานยาตามแพทย์สั่งอย่างเคร่งครัด | Medications for prostate cancer, Take medication strictly as prescribed by doctor | missing |
| 404 | 51111822000006 | Oxaliplatin INJ (100 mg/20mL) Vial(ยานอกบัญชี) | 2 | Cytotoxic Drug | Cytotoxic Drug | missing |
| 405 | 51111822000014 | Oxalip INJ (150 mg/30mL) Vial(ยานอกบัญชี) | 2 | Cytotoxic Drug | Cytotoxic Drug | missing |
| 406 | 51111822000015 | Oxytetracycline 20% L.A.(20 g/100mL) EAF(ยานอกบัญชี) | 1 | ดื่มน้ำเต็มแก้ว ไม่นอนราบอย่างน้อย 30 นาที และใช้ยาให้ครบตามแพทย์สั่ง | Take with a full glass of water; stay upright 30 min; complete as prescribed. | missing |
| 407 | 51111827000001 | Livial Tab | 1 | X | X | missing |
| 408 | 51111828000001 | Androcur 50 Mg Tab(ยานอกบัญชี) | 1 | ยาต้านฮอร์โมนเพศชาย หลังทานอาจมีอาการคลื่นใส้ | Anti-androgenic drugs, may cause nausea after taking | missing |
| 409 | 51111904000015 | Paclitaxel Sol 300 Mg Inj (Paclitaxin)(ยานอกบัญชี) | 2 | Cytotoxic Drug | Cytotoxic Drug | missing |
| 410 | 51121500000001 | Adenosine (6Mg/2Ml) Inj | 3 | rapid bolus i.v.use only at peripheral iv site,do not refrigerate | rapid bolus i.v.use only at peripheral iv site,do not refrigerate | missing |
| 411 | 51121502000004 | Lanoxin Inj | 2 | Administration-IM or IVสามารถให้ได้โดยไม่เจือจาง,หากเจือจางต้องdiluent มากกว่าหรือเท่ากับ 4 เท่า | Administration-IM or IVสามารถให้ได้โดยไม่เจือจาง,หากเจือจางต้องdiluent มากกว่าหรือเท่ากับ 4 เท่า | missing |
| 412 | 51121511000001 | Cordarone 200 Mg Tab | 1 | D | D | missing |
| 413 | 51121511000004 | Amiodarone INJ (150 mg/3mL) Amp | 5 | Dilution-D5W 250 ml stability 25C 24 hrs (only 2 hrs in viaflex),IV by infusion pump conc &lt; 2 mg/ml | Dilution-D5W 250 ml stability 25C 24 hrs (only 2 hrs in viaflex),IV by infusion pump conc &lt; 2 mg/ml | missing |
| 414 | 51121602000001 | Isosorbide dinitrate 5 mg SL TABLET | 1 | อมยาใต้ลิ้นให้ละลาย ห้ามเคี้ยวหรือกลืนทั้งเม็ด | Place under the tongue to dissolve; do not chew or swallow whole. | missing |
| 415 | 51121602000002 | Isosorbide dinitrate 10 mg TABLET | 1 | ยาขยายหลอดเลือด (ไม่ควรดื่มแอลกอฮอล์ กรณีรับประทานยา 2 มื้อ,มื้อเย็นห่างจากยามื้อเช้าอย่างน้อย 7 ชั่วโมง) | (Do not drink alcoholic beverage during treatment period,If take twice daily take the second tablet 7 hours after the first tablet) | missing |
| 416 | 51121608000004 | Cardepine (10Mg/10Ml) Inj | 1 | Dilution-10mg/100 ml Nss **final conc.for use = 0.1mg/ml **,Rate 2-10 mcg/kg/min** ห้ามผสมใน sodium bicarb/LR** | Dilution-10mg/100 ml Nss **final conc.for use = 0.1mg/ml **,Rate 2-10 mcg/kg/min** ห้ามผสมใน sodium bicarb/LR** | missing |
| 417 | 51121703000001 | Captopril TABLET (25 mg) | 1 | (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.), (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | (Take 1 hour before meals or 2 hours after meals), (Do not take with food contained high lipid) | missing |
| 418 | 51121705000003 | Plendil  5 Mg Tab(ยานอกบัญชี) | 1 | ห้ามบดหรือเคี้ยวเม็ดยา | Do Not Chew or Crush | missing |
| 419 | 51121710000001 | Cozaar 50 Mg Tab | 1 | D | D | missing |
| 420 | 51121710000004 | Losartan 50 mg TABLET | 1 | D | D | missing |
| 421 | 51121713000010 | Herbesser 10 mg INJ Amp | 1 | Reconstitution-NSS 5ml slowIV over 3mins IV infusion 1-15 mcg/kg/min ยกเว้น unstable angina max 5 mcg/kg/min | Reconstitution-NSS 5ml slowIV over 3mins IV infusion 1-15 mcg/kg/min ยกเว้น unstable angina max 5 mcg/kg/min | missing |
| 422 | 51121718000001 | Hypodine 0.15 mg TABLET(ยานอกบัญชี) | 1 | รักษาโรคความดันโลหิตสูง, อาจมีอาการวิงเวียนศรีษะ | For hypertension, may cause dizziness | missing |
| 423 | 51121725000002 | Concor 2.5 Mg Tab | 2 | ยาลดความดัน | Hypertention | missing |
| 424 | 51121725000002 | Concor 2.5 Mg Tab | 3 | ยานี้อาจทำให้หัวใจเต้นช้าลงและหลอดลมหดเกร็ง | ฺBradycardia and Brochospasm | missing |
| 425 | 51121730000003 | Tritace 10 Mg Tab(ยานอกบัญชี) | 1 | D | D | missing |
| 426 | 51121739000002 | Isoptin-Sr 240 Mg Tab | 1 | ห้ามบดหรือเคี้ยวเม็ดยา | Do Not Chew or Crush | missing |
| 427 | 51121743000001 | Amlodipine 5 mg TABLET | 1 | ยาลดความดันโลหิตสูง | Antihypertensive drugs | missing |
| 428 | 51121743000003 | Amlodipine 10 mg TABLET | 1 | ยาลดความดันโลหิตสูง | Antihypertensive drugs | missing |
| 429 | 51121759000002 | Olmetec 40 Mg Tab | 1 | ยาลดความโลหิต | Antihypertensive drug | missing |
| 430 | 51121763000001 | Micardis 40 Mg Tab(ยานอกบัญชี) | 1 | (เก็บยาในอุณหภูมิต่ำกว่า 30 องศา เนื่องจากยามีความชื้นง่าย ) | ( Do Not Store Above 30 Degree Celcius ) , Protect From Moisture | missing |
| 431 | 51121773000001 | Zanidip 10 Mg Tab | 1 | (ไม่ทานกับอาหารที่มีไขมันสูง)(ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้) | (Do not take with food contained high lipid)(Do not drink alcoholic beverage during treatment period) | missing |
| 432 | 51121777000002 | Vastarel Mr 35 Mg Tab | 1 | ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | (Do not Crush, Cut, or Chew) | missing |
| 433 | 51121800000002 | Rosuvastatin/Ezetimibe (20/10 mg) TABLET(ยานอกบัญชี) | 1 | หากปวดกล้ามเนื้อหรืออ่อนแรงผิดปกติ โดยเฉพาะร่วมกับปัสสาวะเข้ม ให้พบแพทย์ | Report unexplained muscle pain/weakness, especially with dark urine. | (not set) |
| 434 | 51121800000003 | Rosuvastatin/Ezetimibe (10/10 mg) TABLET | 1 | หากปวดกล้ามเนื้อหรืออ่อนแรงผิดปกติ โดยเฉพาะร่วมกับปัสสาวะเข้ม ให้พบแพทย์ | Report unexplained muscle pain/weakness, especially with dark urine. | (not set) |
| 435 | 51121806000002 | Mevalotin  40 Mg Tab | 1 | X    ยาลดไขมันในเลือด | X     ( antihyperlipidemia ) | missing |
| 436 | 51121810000001 | Atorvastatin 10 mg TABLET | 1 | X    ยาลดไขมันในเลือด | X     ( antihyperlipidemia ) | missing |
| 437 | 51121810000002 | Lipitor 10 Mg Tab | 1 | X    ยาลดไขมันในเลือด | X     ( antihyperlipidemia ) | missing |
| 438 | 51121817000002 | Resincolestiramina POWDER 4 g Sachet | 1 | (ทานยานี้ห่างจากยาอื่น 2 ชั่วโมง)ยา 1 ซองผสมน้ำ 1 แก้ว | 1 pack mix 1 glass of water,take after other drugs 2 hr. | missing |
| 439 | 51121819000001 | Ezetrol 10 Mg Tab | 1 | X    ยาลดไขมันในเลือด | X     ( antihyperlipidemia ) | missing |
| 440 | 51121823000003 | Rosuvastatin 20 mg TABLET | 1 | X, ยาลดไขมันในเลือด | X, Antihyperlipidaemia | missing |
| 441 | 51121823000004 | Rosuvastatin 10 mg TABLET | 1 | ยาลดไขมันในเลือด (หากอ่อนแรงโดยไม่ทราบสาเหตุให้หยุดยาทันทีและรีบกลับมาพบแพทย์) | ( antihyperlipidemia ) | missing |
| 442 | 51121904000008 | Adalat-Cr 30 Mg Tab  (ยานอกบัญชี) | 1 | ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | Do Not Chew or Crush | missing |
| 443 | 51122113000001 | Niaspan Er Tablet(500 Mg)(ยานอกบัญชี) | 1 | รับประทานก่อนนอนหลังของว่างไขมันต่ำ กลืนทั้งเม็ด | Take at bedtime after a low-fat snack; swallow whole. | missing |
| 444 | 51122301000001 | Cardioplegia (20 Ml) Inj | 1 | ใช้โดยบุคลากรทางการแพทย์/ตามวิธีที่ได้รับการฝึกเท่านั้น | Use only by healthcare staff or exactly as professionally trained. | missing |
| 445 | 51122301000002 | Cardioplegia (50 Ml) Inj | 1 | ใช้โดยบุคลากรทางการแพทย์/ตามวิธีที่ได้รับการฝึกเท่านั้น | Use only by healthcare staff or exactly as professionally trained. | missing |
| 446 | 51131506000006 | Recormon Inj (5,000 Unit)(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แช็ง | Kept In A Refrigerator do not freeze | missing |
| 447 | 51131507000003 | NESP Plastic Syringe INJ (20 mcg/0.5mL) (ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น (ห้ามแช่แข็ง) | Kept In A Refrigerator (Do not freeze or shake), SC or IV | missing |
| 448 | 51131508000007 | Eprex Inj (40,000 Unit/Ml) Pfs(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 449 | 51131508000017 | Eprex (4000 Iu/0.4Ml) Inj Pfs(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 450 | 51131508000021 | Espogen Inj (4,000 Iu/Ml) Vial (ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 451 | 51131508000031 | Hema Plus 4000 Unit INJ Vial | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 452 | 51131508000040 | Hema Plus 10000 Unit INJ PFS(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 453 | 51131508000041 | Hema Plus 4000 Unit INJ PFS | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 454 | 51131508000063 | Binocrit (40,000 IU/mL) Inj PFS(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. | missing |
| 455 | 51131508000067 | Hema Plus 40000 Unit INJ PFS(ยานอกบัญชี) | 1 | ยากระตุ้นการสร้างเม็ดเลือด เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 456 | 51131511000001 | Eurofer-Iron 10 mg/mL SYRUP 120 mL | 1 | ทานยานี้อุจจาระอาจเป็นสีดำ , ไม่ทานพร้อมนม ยาลดกรด แคลเซียม | Black Stool May Occur, Don't Take With Milk   Antacid  Calcium | missing |
| 457 | 51131516000001 | Encifer Inj (100 Mg/5Ml) Amp(ยานอกบัญชี) | 1 | mix NSS50-100cc drip&gt;10 mins | mix NSS50-100cc drip&gt;10 mins | missing |
| 458 | 51131516000002 | Venofer Inj | 1 | mix NSS50-100cc drip&gt;10 mins | mix NSS50-100cc drip&gt;10 mins | missing |
| 459 | 51131603000003 | Heparin (Leo) Inj | 4 | หลังเปิดขวดคงตัวนาน 14 วัน,Dilution-20000-30000 iu/ NSS1000 ml stability 25C 24 hrs | หลังเปิดขวดคงตัวนาน 14 วัน,Dilution-20000-30000 iu/ NSS1000 ml stability 25C 24 hrs | missing |
| 460 | 51131604000001 | Warfarin sodium 1 mg TABLET | 2 | X | X | missing |
| 461 | 51131604000002 | Warfarin sodium 2 mg TABLET | 2 | X | X | missing |
| 462 | 51131604000003 | Orfarin 3 Mg Tab | 2 | X | X | missing |
| 463 | 51131604000004 | Warfarin sodium 4 mg TABLET | 2 | X | X | missing |
| 464 | 51131604000005 | Orfarin 5 Mg Tab | 2 | X | X | missing |
| 465 | 51131604000007 | Warfarin sodium 3 mg TABLET | 2 | X | X | missing |
| 466 | 51131604000008 | Warfarin sodium 5 mg TABLET | 2 | X | X | missing |
| 467 | 51131607000001 | Clexane 40 Mg Prefilled Syringe | 3 | ฉีดใต้ผิวหนังตามที่สอน ไม่ถูนวดหลังฉีด; สังเกตเลือดออกหรือช้ำผิดปกติ | Inject under the skin as taught; do not rub the site; watch for bleeding. | missing |
| 468 | 51131607000002 | Clexane 60 Mg Prefilled Syringe | 3 | ฉีดใต้ผิวหนังตามที่สอน ไม่ถูนวดหลังฉีด; สังเกตเลือดออกหรือช้ำผิดปกติ | Inject under the skin as taught; do not rub the site; watch for bleeding. | missing |
| 469 | 51131607000003 | Clexane 80 Mg Prefilled Syringe(ยานอกบัญชี) | 2 | ฉีดใต้ผิวหนังตามที่สอน ไม่ถูนวดหลังฉีด; สังเกตเลือดออกหรือช้ำผิดปกติ | Inject under the skin as taught; do not rub the site; watch for bleeding. | missing |
| 470 | 51131607000006 | Enoxaparin 60 mg/0.6 mL INJ PFS | 1 | ฉีดใต้ผิวหนังตามที่สอน ไม่ถูนวดหลังฉีด; สังเกตเลือดออกหรือช้ำผิดปกติ | Inject under the skin as taught; do not rub the site; watch for bleeding. | missing |
| 471 | 51131616000004 | Innohep INJ (4,500 units/0.45mL) PFS(ยานอกบัญชี) | 1 | ฉีดใต้ผิวหนังตามที่สอน ไม่ถูนวดหลังฉีด; สังเกตเลือดออกหรือช้ำผิดปกติ | Inject under the skin as taught; do not rub the site; watch for bleeding. | missing |
| 472 | 51131708000001 | Pletaal 50 Mg Tab  (ยานอกบัญชี) | 1 | รับประทานก่อนอาหาร30นาที หรือหลังอาหาร2ชม. | Take 30 min before or 2 h after meals. | missing |
| 473 | 51131709000002 | Plavix 75 mg TABLET | 1 | (หากมีผื่นขึ้น มีจ้ำเลือด ท้องเสีย ให้ปรึกษาแพทย์) | (Should Inform Doctor Of Side Effect During The Treatment) | missing |
| 474 | 51131709000004 | Apolets 75 mg TABLET | 1 | อาจเลือดออก/ช้ำง่าย หากเลือดไม่หยุด ปัสสาวะเป็นเลือด หรือถ่ายดำ ให้พบแพทย์ | Bleeding/bruising may occur; seek care for persistent bleeding or black stools. | missing |
| 475 | 51131709000005 | Clopidogrel 75 mg TABLET | 1 | อาจเลือดออก/ช้ำง่าย หากเลือดไม่หยุด ปัสสาวะเป็นเลือด หรือถ่ายดำ ให้พบแพทย์ | Bleeding/bruising may occur; seek care for persistent bleeding or black stools. | missing |
| 476 | 51131800000001 | Prothromplex 600 IU Injection(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น 2-8 C ห้ามแช่แช็ง | Kept in a Refrigerator 2-8C (Not freeze) | missing |
| 477 | 51131802000001 | Novoseven Inj(1Mg/ 1Ml)Vial | 1 | เก็บในตู้เย็น | Kept in refrigeration | missing |
| 478 | 51131806000001 | Monsel'S Solution 500 Ml | 1 | ใช้โดยบุคลากรทางการแพทย์เท่านั้น | For healthcare professional use only. | missing |
| 479 | 51132001000001 | Flexital 400 Mg Tab | 1 | รับประทานพร้อมอาหาร กลืนทั้งเม็ด | Take with meals; swallow whole. | missing |
| 480 | 51141500000002 | Tarlige 10 mg TABLET | 1 | รักษาอาการปวดจากระบบประสาท, อาจทำให้เกิดอาการเวียนศรีษะ | Neuropathic pain, Maybe have Dizziness | missing |
| 481 | 51141505000003 | Phenobarbital Gr.1 (65 mg) TABLET | 1 | D | D | missing |
| 482 | 51141507000001 | Dilantin Infatab 50 Mg Tab | 1 | สามารถหักแบ่ง บด เคี้ยวเม็ดยาได้ และรับประทานห่างจากอาหาร 1 ชั่วโมง | D  protect from light and keep in temp below 25 C | missing |
| 483 | 51141513000003 | Carbamazepine 200 mg TABLET | 1 | ยานี้อาจทำให้ง่วงซึม, ถ้ามีผื่นขึ้นให้ปรึกษาแพทย์ | (May cause drowsiness, Should Inform Doctor Of Side Effect During The Treatment) | missing |
| 484 | 51141518000005 | Levetiracetam 500 mg TABLET | 1 | อาจทำให้เกิดอาการบวมรุนแรง | Maybe it causes angioedema | missing |
| 485 | 51141525000002 | Dilantin 100 Mg Cap | 1 | D ห้ามแกะแคปซูลออก และห้ามใช้ถ้าสีแคปซูลเปลี่ยนเก็บให้พ้นแสงและอุณหภูมิตำกว่า 25 องศา | D protect from light and keep in temp below 25 C | missing |
| 486 | 51141525000006 | Dilantin (250 Mg/5Ml) Inj | 1 | Dilution-NSS 50 ml stability 2-8 C 1hr Max conc.10mg/mL,Only IV infusion.Max rate 50mg/min.***Vesicant drug | Dilution-NSS 50 ml stability 2-8 C 1hr Max conc.10mg/mL,Only IV infusion.Max rate 50mg/min.***Vesicant drug | missing |
| 487 | 51141525000007 | Dilantin Oral SUSP (125 mg/5 mL)(237 mL)(ยานอกบัญชี) | 1 | ยานี้อาจทำให้เวียนศีรษะ หรือง่วงซึม | Maybe it causes dizziness or drowsiness | missing |
| 488 | 51141530000002 | Depakine 200 Mg Tab | 1 | D ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | D Do Not Chew or Crush | missing |
| 489 | 51141530000003 | Depakine Chrono 500 Mg Tab | 1 | ห้ามบดหรือเคี้ยวเม็ดยา | Do Not Chew or Crush | missing |
| 490 | 51141530000006 | Depakine (400 Mg/4 Ml) Inj | 2 | Reconstitution-diluent in package for IVbolus &gt;3 mins,Dilution-NSS 50ml  for IVinfusion1-2 mg/kg/hr | Reconstitution-diluent in package for IV bolus &gt;3 mins,Dilution- NSS 50ml  for IVinfusion1-2 mg/kg/hr | missing |
| 491 | 51141534000001 | Lyrica (75 Mg) Cap | 1 | (อาจทำให้ง่วงนอน) | May cause drowsiness | missing |
| 492 | 51141534000002 | Lyrica (150 Mg) Capsule | 1 | (อาจทำให้ง่วงนอน) | May cause drowsiness | missing |
| 493 | 51141534000003 | Lyrica Capsule (25 Mg) | 1 | (อาจทำให้ง่วงนอน) | May cause drowsiness | missing |
| 494 | 51141542000003 | Midazolam 5 mg/mL INJ Amp | 2 | D | D | missing |
| 495 | 51141542000005 | Midazolam 15 mg/3 mL INJ Amp | 2 | D | D | missing |
| 496 | 51141601000001 | Amitriptyline 10 mg TABLET | 1 | D (ไม่ทานพร้อมอาหารที่มีเส้นใยสูง) | D (Do not take with food contained high fiber) | missing |
| 497 | 51141601000002 | Amitriptyline 25 mg TABLET | 1 | D (ไม่ทานพร้อมอาหารที่มีเส้นใยสูง) | D (Do not take with food contained high fiber) | missing |
| 498 | 51141625000001 | Nortriptyline Tablet (10 Mg) | 1 | D | D | missing |
| 499 | 51141625000003 | Nortriptyline Tablet (25 Mg) | 3 | D | D | missing |
| 500 | 51141633000005 | Lexapro Oral Drops (20mg/ml)(15 mL)(ยานอกบัญชี) | 2 | ใช้ตามตำแหน่งและขนาดที่แพทย์สั่ง ห้ามให้ปลายหลอดสัมผัสผิว | Use at the prescribed site/dose; keep dropper tip from touching surfaces. | missing |
| 501 | 51141634000007 | Abilify TABLET (2 mg)(ยานอกบัญชี) | 1 | รักษาสมดุลสารสื่อประสาทในสมอง | Antidepressants | missing |
| 502 | 51141634000009 | Rexulti TABLET (1 mg)(ยานอกบัญชี) | 1 | รักษาสมดุลสารสื่อประสาทในสมอง (ยานี้อาจทำให้ท้องผูก ปวดศรีษะ ใจสั่น)) | Antidepressants | missing |
| 503 | 51141636000003 | Efexor-Xr 150 Mg  Cap(ยานอกบัญชี) | 1 | ห้ามหักแบ่ง หรือบดเคี้ยวเม็ดยา | (Do not Crush, Cut, or Chew) | missing |
| 504 | 51141636000004 | Efexor Xr 37.5 Mg Cap(ยานอกบัญชี) | 1 | ห้ามหักแบ่ง หรือบดเคี้ยวเม็ดยา | (Do not Crush, Cut, or Chew) | missing |
| 505 | 51141703000004 | Olanzapine 5 mg TABLET(ยานอกบัญชี) | 1 | ช่วยฟื้นฟูความสมดุลของสารเคมีในสมอง หลีกเลี่ยงการดื่มแอลกอฮอล์ในระหว่างที่ใช้ยา | Helps restore chemical balance in the brain. Avoid drinking alcohol while taking this medication. | missing |
| 506 | 51141706000002 | Somazina 1000 Mg Inj | 1 | IM or slow IV (5 mins),or slow IV infusion dilute in NSS 50 ml 40-60 drops/min | IM or slow IV (5 mins),or slow IV infusion dilute in NSS 50 ml 40-60 drops/min | missing |
| 507 | 51141732000010 | Latuda TABLET (40 mg)(ยานอกบัญชี) | 1 | รับประทานพร้อมอาหารอย่างน้อย350กิโลแคลอรี | Take with food containing at least 350 calories. | missing |
| 508 | 51141803000005 | Chloral Hydrate Crystal | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 509 | 51141807000001 | Rohypnol 1 mg TABLET | 1 | (ทานเวลานอนไม่หลับ) ยานอนหลับ (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | ( For Insomnia ) (Do not take with food contained high lipid) | missing |
| 510 | 51141821000001 | Doxylamine 25 mg TABLET | 1 | แก้แพ้ แก้คัน ลดน้ำมูก อาจมีอาการง่วงซึมหลังรับประทานยา | For allergy and  runny nose | missing |
| 511 | 51141903000001 | Lithium carbonate 300 mg CAPSULE | 1 | D | D | missing |
| 512 | 51141916000001 | Lorazepam 1 mg TABLET | 3 | D (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | D (Do not take with food contained high lipid) | missing |
| 513 | 51141916000002 | Lorazepam 2 mg TABLET | 2 | ยารักษาอาการวิตกกังวลและปัญหาการนอน (งดดื่มแอลกอฮอล์ขณะใช้ยา ) | — | missing |
| 514 | 51141916000003 | Lorazepam 0.5 mg TABLET | 1 | D (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | D (Do not take with food contained high lipid) | missing |
| 515 | 51141919000003 | Alprazolam 0.25 mg TABLET | 1 | D (ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้) | D -(Do not drink alcoholic beverage during treatment period) | missing |
| 516 | 51141919000005 | Alprazolam 0.5 mg TABLET | 1 | D (ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้) | D -(Do not drink alcoholic beverage during treatment period) | missing |
| 517 | 51141920000002 | Diazepam 5 mg CAPSULE | 1 | D (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | D (Do not take with food contained high lipid) | missing |
| 518 | 51141920000003 | Diazepam 2 mg TABLET | 1 | - (ไม่ทานพร้อมอาหารที่มีไขมันสูง) | - (Do not take with food contained high lipid) | missing |
| 519 | 51141920000007 | Diazepam 10 mg/2 mL INJ Amp | 2 | IM or IV (undilute)  slowly IV over 5 mg/mins,ห้ามผสมกับยาอื่น | IM or IV (undilute)  slowly IV over 5 mg/mins,ห้ามผสมกับยาอื่น | missing |
| 520 | 51142001000001 | Tylenol 8 Hour  (650 Mg) Caplet | 1 | ยาแก้ปวด-ลดไข้ | For pain or fever | missing |
| 521 | 51142001000007 | Paracetamol 100 mg/mL SOL DROP 15 mL | 1 | ยาแก้ปวด-ลดไข้ | For Pain Or Fever | missing |
| 522 | 51142001000010 | Tempra-Drops (15 mL) | 1 | ใช้ตามตำแหน่งและขนาดที่แพทย์สั่ง ห้ามให้ปลายหลอดสัมผัสผิว | Use at the prescribed site/dose; keep dropper tip from touching surfaces. | missing |
| 523 | 51142001000013 | Tylenol Infant Drop 80 Mg/ 0.8Ml | 1 | (เขย่าขวดก่อนใช้ยา) ยาแก้ปวด-ลดไข้ | (Shake Well Before Use) For Pain Or Fever | missing |
| 524 | 51142001000016 | Paracetamol (120Mg/5Ml) Syr 60Ml | 1 | (เขย่าขวดก่อนใช้ยา) ยาแก้ปวด-ลดไข้ | (Shake Well Before Use) For Pain or Fever | missing |
| 525 | 51142001000018 | Tylenol 160Mg/5Ml Susp 60Ml | 1 | ยาแก้ไข้-ระงับปวด ( 5 ซีซี = 1 ช้อนชา) | (Shake Well Before Use)  For Pain or Fever | missing |
| 526 | 51142001000019 | Tempra Forte Syr **ฟ้า**(250 mg/5 mL) (60Ml) | 1 | (เขย่าขวดก่อนใช้ยา) ยาแก้ปวด-ลดไข้ | (Shake Well Before Use) For Pain Or Fever | missing |
| 527 | 51142001000033 | Paracetamol 500 mg TABLET | 1 | ยาแก้ปวด-ลดไข้ // ไม่ควรทานเกิน 6 เม็ดต่อวัน | For Pain or Fever // Not take more than 6  tablets per day | missing |
| 528 | 51142001000035 | Paramed 325 Mg Tab | 1 | ยาแก้ปวด-ลดไข้, ไม่ควรทานเกิน 9 เม็ดต่อวัน | For Pain or Fever, Not take more than 9  tablets per day | missing |
| 529 | 51142001000036 | Paracetamol 125 mg SUPPO | 1 | ยาแก้ปวด-ลดไข้ (แกะยาออกจากฟอยด์ก่อนเหน็บ) | For Pain or Fever | missing |
| 530 | 51142001000037 | Panadol 6-12(Orange)(250 Mg/5 Ml)(60 Ml) | 1 | (เขย่าขวดก่อนใช้ยา) ยาแก้ปวด-ลดไข้ | (Shake Well Before Use) For Pain Or Fever | missing |
| 531 | 51142001000048 | Bakamol Syrup (120 mg/5 mL)(60 mL) | 1 | (เขย่าขวดก่อนใช้ยา) ยาแก้ปวด-ลดไข้ | (Shake Well Before Use) For Pain Or Fever | missing |
| 532 | 51142001000061 | Paracetamol 120 mg SUPPO | 1 | ยาแก้ปวด-ลดไข้ (แกะยาออกจากฟอยด์ก่อนเหน็บ) | For Pain or Fever | missing |
| 533 | 51142002000004 | Aspirin Gr.5 TABLET | 1 | (รับประทานหลังอาหารทันที หรือดื่มน้ำตามมากๆ) | (Take After Meal Immediately) | missing |
| 534 | 51142002000005 | Aspirin 81 mg EC TABLET | 1 | (รับประทานหลังอาหารทันที หรือดื่มน้ำตามมากๆ) | (Take After Meal Immediately) | missing |
| 535 | 51142002000007 | Asa.Cardiprin 100 Mg Tab | 1 | (รับประทานหลังอาหารทันทีหรือดื่มน้ำตามมากๆ) | (Take Immediately Affter Meal ) | missing |
| 536 | 51142003000007 | Pentasa Enema(1G/100 Ml)(Mesalazine)(ยานอกบัญชี) | 1 | ใช้ทางทวารหนักตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use rectally as prescribed; wash hands before and after use. | missing |
| 537 | 51142003000008 | Salofalk Enema 60 Ml(ยานอกบัญชี) | 1 | ใช้ทางทวารหนักตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use rectally as prescribed; wash hands before and after use. | missing |
| 538 | 51142003000011 | Salofalk Suppo 500 Mg (ยานอกบัญชี) | 1 | ยาใช้ภายนอก ห้ามรับประทาน | — | missing |
| 539 | 51142003000011 | Salofalk Suppo 500 Mg (ยานอกบัญชี) | 2 | เก็บที่อุณหภูมิไม่เกิน 25 องศา | — | missing |
| 540 | 51142012000004 | Mefenamic acid 500 mg TABLET | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 541 | 51142103000002 | diclofenac 25 Mg Tab(ยานอกบัญชี) | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 542 | 51142104000002 | Diclofenac 50 Mg Tab(ยานอกบัญชี) | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 543 | 51142106000002 | Ibuprofen 200 mg TABLET | 3 | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | (Take after meal immediately) For Pain-Fever-Inflammation | (not set) |
| 544 | 51142106000003 | Spedifen Tablet (400 Mg) | 1 | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | (Take after meal immediately) For Pain-Fever-Inflammation | missing |
| 545 | 51142106000012 | Ibuprofen 400 mg TABLET | 1 | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | missing |
| 546 | 51142106000013 | Ibuprofen Ped 100mg/5mL SUSP 60mL | 1 | (ทานหลังอาหารทันที) แก้ปวด-ลดไข้-ลดอักเสบของข้อและกล้ามเนื้อ | (Take after meal immediately) For pain-fever-inflammation | missing |
| 547 | 51142107000001 | Indometacin Capsule (25 Mg)(ยานอกบัญชี) | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 548 | 51142107000004 | Elmetacin Spray | 1 | (ยาใช้ภายนอก ห้ามรับประทาน)  แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ | (For external use only) For pain (Anti-inflammatory) | missing |
| 549 | 51142109000001 | Naproxen 250 mg TABLET | 1 | กินหลังอาหาร หากถ่ายดำ อาเจียนเป็นเลือด หรือปวดท้องมาก ให้หยุดยาและพบแพทย์ | Take with food; stop and seek care for black stools, vomiting blood, or severe pain. | missing |
| 550 | 51142110000002 | Synflex 275 mg TABLET | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 551 | 51142114000003 | Difflam Forte Throat Spray (15 Ml) | 1 | พ่นคอตามคำแนะนำ หลีกเลี่ยงการใช้เกินขนาด | Spray into the throat as directed; do not exceed the recommended dose. | missing |
| 552 | 51142114000005 | Difflam Solution 200 Ml  (ยานอกบัญชี) | 1 | กลั้วปาก/คอตามแพทย์สั่ง แล้วบ้วนทิ้ง ห้ามกลืน | Rinse/gargle as prescribed, then spit out; do not swallow. | missing |
| 553 | 51142114000010 | D Throat Spray 0.3% Lemon Flavor 15 mL | 1 | บรรเทาอาการอักเสบในช่องปาก, หลีกเลี่ยงการสัมผัสดวงตา | Relieves oral inflammation, Avoid contact with the eye | missing |
| 554 | 51142114000011 | D Throat Spray 0.15% Lemon Flavor 15 mL | 1 | บรรเทาอาการปวดและอักเสบในช่องปากและคอ | Relieves pain and inflammation in the mouth and throat | missing |
| 555 | 51142131000002 | Celebrex 400 Mg Cap | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 556 | 51142131000003 | Celecoxib 200 mg CAPSULE | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-Take after meal immediately) | missing |
| 557 | 51142131000005 | Celecoxib CAPSULE (400 mg) | 1 | กินหลังอาหาร หากถ่ายดำ อาเจียนเป็นเลือด หรือปวดท้องมาก ให้หยุดยาและพบแพทย์ | Take with food; stop and seek care for black stools, vomiting blood, or severe pain. | missing |
| 558 | 51142138000002 | Ketolac 30 mg/mL INJ Amp | 1 | เก็บให้พ้นแสงที่อุณหภูมิห้องตำกว่า 30 C | protect from light and keep in room temp below 30 C | missing |
| 559 | 51142148000007 | Vislube EYE DROP (20'S) | 1 | ไม่เก็บยาไว้เกิน 12 ชั่วโมงหลังเปิดหลอดใช้แล้ว | After Opening the cap ,should use within 12 hours | missing |
| 560 | 51142148000042 | Hyruan ONE Penfilled (60mg/3mL) Syringe | 1 | เก็บไว้ในตู้เย็น ห้ามแช่แช็ง | Kept In A Refrigerator do not freeze | missing |
| 561 | 51142149000006 | Viartril-S (1500 Mg) Sachet | 1 | ละลายทั้งซองในน้ำแล้วดื่มตามแพทย์สั่ง | Dissolve the sachet in water and take as prescribed. | missing |
| 562 | 51142151000001 | Airtal 100 mg TABLET(ยานอกบัญชี) | 1 | บรรเทาอาการปวดและการอักเสบ (งดเครื่องดื่มประเภทแอลกอฮอล์ขณะทานยานี้) | Relieves pain and inflammation (avoid alcoholic beverages while taking this medicine). | missing |
| 563 | 51142153000002 | Arcoxia 60 Mg Tab | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-take after meal immediately) | missing |
| 564 | 51142153000003 | Arcoxia 90 Mg Tab | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-take after meal immediately) | missing |
| 565 | 51142153000004 | Arcoxia 120 Mg Tab | 2 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-take after meal immediately) | missing |
| 566 | 51142153000005 | Etoricoxib 90 mg TABLET | 1 | กินหลังอาหาร หากถ่ายดำ อาเจียนเป็นเลือด หรือปวดท้องมาก ให้หยุดยาและพบแพทย์ | Take with food; stop and seek care for black stools, vomiting blood, or severe pain. | missing |
| 567 | 51142153000013 | B-Coxib HB 90 mg TABLET | 1 | แก้ปวด ลดอักเสบของข้อและกล้ามเนื้อ (ทานหลังอาหารทันที) | For pain (Anti-inflammatory-take after meal immediately) | missing |
| 568 | 51142206000029 | Morphine SYRUP (10 mg/5 mL)(60 mL) | 2 | (เขย่าขวดก่อนรับประทานยา)  ไม่ทานร่วมกับเครื่องดื่มแอลกฮอล์ | (Shake Well Before Use)Do not drink alcoholic beverage during treatment period | missing |
| 569 | 51142219000004 | Fentanyl TTS 12 mcg/Hour (2.1 mg/Patch) | 1 | (ยาใช้ภายนอก ห้ามรับประทาน) ติดพลาสเตอร์ยาบนผิวหนังบริเวณทรวงอก,หรือต้นแขนที่แห้ง,ไม่มีขน ห้ามตัดแบ่ง | (For external use only) Patch Transdermal at Dry and Hairless ,Area : Chest, Upper Arm. Do not cut. | missing |
| 570 | 51142219000005 | Fentanyl TTS 25 mcg/Hour (4.2 mg/Patch) | 1 | (ยาใช้ภายนอก ห้ามรับประทาน) ติดพลาสเตอร์ยาบนผิวหนังบริเวณทรวงอก,หรือต้นแขนที่แห้ง,ไม่มีขน ห้ามตัดแบ่ง | (For external use only) Patch Transdermal at Dry and Hairless ,Area : Chest, Upper Arm. Do not cut. | missing |
| 571 | 51142219000006 | Fentanyl TTS 50 mcg/Hour (8.4 mg/Patch) | 1 | (ยาใช้ภายนอก ห้ามรับประทาน) ติดพลาสเตอร์ยาบนผิวหนังบริเวณทรวงอก,หรือต้นแขนที่แห้ง,ไม่มีขน ห้ามตัดแบ่ง | (For external use only) Patch Transdermal at Dry and Hairless ,Area : Chest, Upper Arm. Do not cut. | missing |
| 572 | 51142219000008 | Fentanyl 0.1 mg/2 mL INJ Amp | 3 | ห้ามฉีดเข้าไขสันหลัง  fentanyl 50 mcg/ml | Fentanyl (2 mL/100 mcg) Inj.(IV/IM) &gt;&lt;// | missing |
| 573 | 51142219000009 | Fentanyl 0.5 mg/10 mL INJ Amp | 3 | ห้ามฉีดเข้าไขสันหลัง  fentanyl 50 mcg/ml | Fentanyl (500 mcg/10mL) Inj. &gt;&lt; // | missing |
| 574 | 51142219000014 | Fentanyl INJ (25 mcg/2.5 mL)PFS | 2 | ห้ามฉีดเข้าไขสันหลัง | ห้ามฉีดเข้าไขสันหลัง | missing |
| 575 | 51142219000016 | Fentanyl INJ (50 mcg/5 mL)PFS | 3 | ห้ามฉีดเข้าไขสันหลัง | ห้ามฉีดเข้าไขสันหลัง | missing |
| 576 | 51142226000001 | Methadone 5 mg TABLET (Yellow) | 2 | รักษาอาการปวด//  อาจมีอาการคลื่นไส้ อาเจียน ท้องผูก | For pain // May cause nausea, vomiting, constipation. | missing |
| 577 | 51142235000001 | Tramadol 50 mg CAPSULE | 1 | แก้ปวด | For Pain | missing |
| 578 | 51142235000001 | Tramadol 50 mg CAPSULE | 2 | (อาจทำให้ง่วงนอน) | (May cause drowsiness) | missing |
| 579 | 51142235000003 | Tramal Retard 100 mg PR TABLET | 1 | ( ทานเฉพาะเวลาปวด)   ยาแก้ปวด | ( For  Severe Pain ) | missing |
| 580 | 51142302000001 | Naloxone 0.4 mg/mL INJ Amp | 1 | Dilution-NSS 100 ml stability 25C 24hrs(final conc.4 mcg/ml),Intratracheal /IV push &gt;30 sec.(undiluted)/ IV infusion | Dilution-NSS 100 ml stability 25C 24hrs(final conc.4 mcg/ml),Intratracheal /IV push &gt;30 sec.(undiluted)/ IV infusion | missing |
| 581 | 51142302000001 | Naloxone 0.4 mg/mL INJ Amp | 3 | "Trigger tool" โปรดทบทวนประวัติการใช้ยาทั้งหมด | — | missing |
| 582 | 51142503000002 | Madopar (100/25 mg) Disp TABLET(ยานอกบัญชี) | 1 | ไม่ทานพร้อมธาตุเหล็ก-แคลเซียม-นม-ยาเคลือบกระเพาะ (ทานยาก่อนอาหารครึ่งชั่วโมง) ละลายยาในน้ำหนึ่งส่วนสี่แก้ว(25-50มล.) | Do not take with antacid  milk  calcium  iron compound. (Take Half an Hour Before Meal) Dissolve with 25-50 ml. of water if need. | missing |
| 583 | 51142508000005 | Sifrol Er Tablet (0.375 Mg) | 1 | กลืนทั้งเม็ด/แคปซูล ห้ามบดหรือเคี้ยว รับประทานตามแพทย์สั่ง | Swallow whole; do not crush or chew. Take as prescribed. | missing |
| 584 | 51142513000002 | Selegiline 5 mg TABLET | 1 | ยารักษาพาร์กินสัน | Treatment of Parkinson disease | missing |
| 585 | 51142514000001 | Sinemet (100/25 mg) TABLET | 1 | ไม่ทานพร้อมธาตุเหล็ก-แคลเซียม-นม-ยาเคลือบกระเพาะ | Do not take with antacid  milk  calcium  iron compound | missing |
| 586 | 51142514000002 | Sinemet (250/25 mg) TABLET | 1 | ไม่ทานพร้อมธาตุเหล็ก-แคลเซียม-นม-ยาเคลือบกระเพาะ | Do not take with antacid  milk  calcium  iron compound | missing |
| 587 | 51142618000001 | Concerta 18 Mg Cap | 1 | (ยานี้อาจทำให้นอนไม่หลับ) | (May cause palpitation, insomnia) | missing |
| 588 | 51142618000002 | Concerta 36 Mg Cap | 1 | (ยานี้อาจทำให้นอนไม่หลับ) | (May cause palpitation, insomnia) | missing |
| 589 | 51142618000004 | Ritalin 10 mg TABLET | 1 | (ยานี้อาจทำให้นอนไม่หลับ) | (May cause palpitation, insomnia) | missing |
| 590 | 51142618000005 | Concerta 27 mg PR TABLET | 1 | (ยานี้อาจทำให้นอนไม่หลับ) | (May cause palpitation, insomnia) | missing |
| 591 | 51142618000013 | Ritalin LA 20 mg PR CAPSULE | 2 | ขวดละ 30 เม็ด | 30 Capsules per bot | missing |
| 592 | 51142619000002 | Aromatic Ammonia Solution (30 Ml) | 1 | ใช้ตามคำสั่งบุคลากรทางการแพทย์ ห้ามรับประทาน | Use only as directed by healthcare staff; do not swallow. | missing |
| 593 | 51142904000003 | Lidocaine Powder | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 594 | 51142937000004 | Xylocaine 2% Jelly 30 Gm | 1 | ใช้เฉพาะบริเวณที่กำหนดตามแพทย์สั่ง หลีกเลี่ยงเข้าตา | Apply only to the directed area as prescribed; avoid eyes. | missing |
| 595 | 51142937000005 | Chalocaine 2% Jelly 20 g | 1 | ใช้เฉพาะบริเวณที่กำหนดตามแพทย์สั่ง หลีกเลี่ยงเข้าตา | Apply only to the directed area as prescribed; avoid eyes. | missing |
| 596 | 51142937000006 | Lidocaine 2% VISCOUS (mL) | 1 | ใช้ในปากตามแพทย์สั่ง ระวังการกิน/ดื่มขณะปากยังชา | Use in the mouth as prescribed; avoid eating/drinking while numb. | missing |
| 597 | 51142937000007 | Xylocaine 2% Viscous (Ml) | 1 | ใช้ในปากตามแพทย์สั่ง ระวังการกิน/ดื่มขณะปากยังชา | Use in the mouth as prescribed; avoid eating/drinking while numb. | missing |
| 598 | 51142937000012 | Xylocaine 1% (20 Ml) Inj | 3 | มีอายุ 3 วันหลังเปิดใช้ | มีอายุ 3 วันหลังเปิดใช้ | missing |
| 599 | 51142937000049 | Lidocaine 10% CREAM 500 g | 1 | ยาชา, ยาใช้ภายนอกห้ามรับประทาน | Local anesthetics, external medications should not be taken orally. | missing |
| 600 | 51142942000002 | Sevoflurane Inhalation Anesthetic(250mL) | 1 | ใช้สำหรับการทำให้สลบ (ระงับความรู้สึกทั่วร่างกาย) | General Anesthesia | missing |
| 601 | 51142943000008 | Tetracaine 0.5% EYE DROP 1 mL Tube | 1 | ยาชาเฉพาะที่สำหรับดวงตา (ใช้ภายใต้การดูแลของแพทย์เท่านั้น) | Local anesthesia for the eyes (use only under the supervision of a physician) | missing |
| 602 | 51151501000003 | Ucholine 10 Mg Tab | 1 | (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | (Take 1 hour before meals or 2 hours after meals) | missing |
| 603 | 51151509000005 | Aricept TABLET (23 mg)(ยานอกบัญชี) | 1 | ยาช่วยชะลอการเสื่อมของความจำและการรับรู้, ทานแล้วอาจปัญหาในการนอนหลับ | — | missing |
| 604 | 51151515000006 | Exelon Patch 5 Cm(4.6Mg/D)(ยานอกบัญชี) | 1 | Exelon PATCH 5 (4.6 mg/ 24 hr)@ | Exelon PATCH 5 (4.6 mg/ 24 hr)@ | missing |
| 605 | 51151616000001 | Atropine (Gr. 1/100) Inj | 2 | Administer undiluted by rapid IV(anticholinergic agent) | Administer undiluted by rapid IV(anticholinergic agent) | missing |
| 606 | 51151703000002 | Epipen 0.3 mg/0.3 mL Auto-injector(ยานอกบัญชี) | 1 | Epipen (***0.3*** mg) INJECTION(Yellow) | Epipen (***0.3*** mg) INJECTION(Yellow) | missing |
| 607 | 51151703000003 | Epipen Jr 0.15 mg/0.3 mL Auto-injector(ยานอกบัญชี) | 1 | ฉีดเข้ากล้ามต้นขาด้านนอกเมื่อแพ้รุนแรง แล้วไปฉุกเฉินทันที | Inject into outer thigh for severe allergy; seek emergency care immediately. | missing |
| 608 | 51151710000001 | Phenylephrine 10% EYE DROP 10 mL | 1 | เก็บยาในตู้เย็น, ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | Keep in refrigerator,(Do Not Use After Opening 1 Month) | missing |
| 609 | 51151716000002 | Isoprenaline HCl 0.2 mg/mL INJ Amp(ยานอกบัญชี) | 1 | Monitoring: ECG, heart rate, and blood pressure monitoring due to risks of tachycardia and arrhythmia | Monitoring: ECG, heart rate, and blood pressure monitoring due to risks of tachycardia and arrhythmia | missing |
| 610 | 51151719000003 | Pseudoephedrine 30 mg/5 mL SYRUP 60 mL | 1 | ยาแก้คัดจมูก | Stuffy nose | missing |
| 611 | 51151727000003 | Norepinephrine Inj (4 Mg/4 Ml)Amp | 5 | **Not recommend dilute in NSSและ sodium bicarbonate**,Dilution-D5W 1000ml stability 25C 24hrs | **Not recommend dilute in NSSและ sodium bicarbonate**,Dilution-D5W 1000ml stability 25C 24hrs | missing |
| 612 | 51151743000002 | Pseudoephedrine 30 mg TABLET | 1 | แก้คัดจมูก  หูอื้อ หรืออาการตามแพทย์สั่ง อาจทำให้ใจสั่น | Stuffy nose Or As Doctor Directed  May cause palpitation | missing |
| 613 | 51151743000003 | Pseudoephedrine Tablet (60 Mg) | 1 | แก้คัดจมูก  หูอื้อ หรืออาการตามแพทย์สั่ง อาจทำให้ใจสั่น | Stuffy nose Or As Doctor Directed  May cause palpitation | missing |
| 614 | 51151801000001 | Atenolol 25 mg TABLET | 2 | รับประทานตามแพทย์สั่ง กลืนพร้อมน้ำ | Take as prescribed; swallow with water. | (not set) |
| 615 | 51151801000002 | Atenolol 50 mg TABLET | 2 | รับประทานตามแพทย์สั่ง กลืนพร้อมน้ำ | Take as prescribed; swallow with water. | (not set) |
| 616 | 51151805000002 | Timolol 0.5% EYE DROP 5 mL | 1 | ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | Do Not Use After Opening 1 Month) | missing |
| 617 | 51151812000002 | Propranolol 40 mg TABLET | 1 | รับประทานตามแพทย์สั่ง กลืนพร้อมน้ำ | Take as prescribed; swallow with water. | (not set) |
| 618 | 51151817000001 | Harnal Ocas (0.4Mg) Tab | 1 | ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา | Do Not Chew or Crush | (not set) |
| 619 | 51151822000002 | Betaloc Zok Tablet(100 Mg) | 1 | ห้ามบดหรือเคี้ยวเม็ดยา | Do not crush or chew | missing |
| 620 | 51151824000006 | Cardura Xl Tablet (4 Mg) | 1 | ห้ามหักแบ่ง หรือบดเคี้ยวเม็ดยา | Do not Crush, Cut, Chew, or Divide. | missing |
| 621 | 51151901000002 | Lioresal 10 Mg Tab | 2 | (อาจทำให้ง่วงนอน) | (It may cause drowsiness) | (not set) |
| 622 | 51151917000002 | Sirdalud 4 Mg Tab(ยานอกบัญชี) | 2 | (อาจทำให้ง่วงนอน) | (It may cause drowsiness) | (not set) |
| 623 | 51152001000003 | Atracurium INJECTION (25 mg/2.5 mL)&gt;&lt; | 1 | ( เก็บไว้ในตู้เย็น) | ( Kept in a Refrigerator ) | missing |
| 624 | 51152001000004 | Atracurium INJECTION (50mg/5ml) &gt;&lt; | 2 | (เก็บไว้ในตู้เย็น) | (Kept In A Refrigerator) | missing |
| 625 | 51152006000001 | Nimbex (2 Mg/1Ml) 5 Ml Inj | 2 | Adminitstration -IVpush /IVinfusion dilute in Nss เก็บยาในตู้เย็น,( final conc. 0.1 - 2 mg/ml)***Do not mix with LR*** | Adminitstration -IVpush /IVinfusion dilute in Nss เก็บยาในตู้เย็น,( final conc. 0.1 - 2 mg/ml)***Do not mix with LR*** | missing |
| 626 | 51152006000003 | Cisatracurium (2 Mg/1mL) (5 mL) INJ(ยานอกบัญชี) | 1 | Adminitstration -IVpush /IVinfusion dilute in Nss เก็บยาในตู้เย็น,( final conc. 0.1 - 2 mg/ml)***Do not mix with LR*** | Adminitstration -IVpush /IVinfusion dilute in Nss เก็บยาในตู้เย็น,( final conc. 0.1 - 2 mg/ml)***Do not mix with LR*** | missing |
| 627 | 51161500150000 | Spiolto Respimat Reusable (2.5/2.5 mcg) INH SOLN (60 D)(ยานอกบัญชี) | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the device correctly and the prescribed number of puffs. | missing |
| 628 | 51161508000005 | VENtolin Evohaler (200 D) | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the device correctly and the prescribed number of puffs. | missing |
| 629 | 51161508000013 | Salbutamol 2 mg TABLET | 1 | ยาขยายหลอดลม ยานี้อาจทำให้ใจสั่น นอนไม่หลับ | Bronchodilator May cause palpitation, insomnia | missing |
| 630 | 51161515000001 | Singulair 4 Mg Tab | 1 | เคี้ยวให้ละเอียดก่อนกลืน | Chew before swallow | missing |
| 631 | 51161515000004 | Singulair 10 Mg Tab | 1 | ยารักษาหอบหืด,ภูมิแพ้ (หากมีประวัติปัญหาด้านสุขภาพจิตแจ้งแพทย์ก่อนใช้ยา) | Asthma and allergy medications (inform your doctor if you have a history of mental health issues before using these medications). | missing |
| 632 | 51161515000006 | Singulair 4 Mg Granules | 1 | 1 ซองละลายในน้ำ 5 ซีซี | Dissolve 1 Sachet  in 5 mL of water | missing |
| 633 | 51161524000001 | Spiriva Combopack | 1 | Spiriva (18 mcg)with Handihaler Set(box) | Spiriva (18 mcg)with Handihaler Set(box) | missing |
| 634 | 51161524000002 | Spiriva 18 Mcg Refill(30Cap/Box)(ยานอกบัญชี) | 1 | ใช้แคปซูลกับ HandiHaler เพื่อสูดเท่านั้น ห้ามกลืนแคปซูล | Inhale capsule using HandiHaler only; do not swallow the capsule. | missing |
| 635 | 51161524000004 | Spiriva Respimat Inhaler(2.5mcg/D)(60 D) | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the device correctly and the prescribed number of puffs. | (not set) |
| 636 | 51161524000005 | Spiolto Respimat (2.5/2.5 Mcg) INHALER(ยานอกบัญชี) | 1 | สูดยาตามเทคนิคของอุปกรณ์และจำนวนครั้งที่แพทย์สั่ง | Inhale using the device correctly and the prescribed number of puffs. | missing |
| 637 | 51161616000003 | Merislon 12 mg TABLET | 1 | รับประทานตามแพทย์สั่ง กลืนพร้อมน้ำ | Take as prescribed; swallow with water. | (not set) |
| 638 | 51161621000005 | Telfast SUSP (6 mg/mL)(60mL) | 1 | ยาแก้แพ้-ลดน้ำมูก-แก้คัน | For Allergy-Runny Nose-Itching | missing |
| 639 | 51161629000002 | Zyrtec 10 Mg Tab | 1 | (ทานยานี้แล้วอาจง่วงนอน) ยาแก้แพ้-แก้คัน-ลดน้ำมูก | ( It May Cause Drowsiness ) Antihistamine-Allergy-Runny Nose | (not set) |
| 640 | 51161629000004 | Cetirizine 5 mg/5 mL SYRUP 100 mL | 1 | ยาแก้แพ้-ลดน้ำมูก-แก้คัน | For Allergy-Runny Nose-Itching | missing |
| 641 | 51161629000005 | Zyrtec oral SOLUTION (1 mg/mL)(75 mL) | 2 | ยาแก้แพ้-ลดน้ำมูก-แก้คัน | For Allergy-Runny Nose-Itching | (not set) |
| 642 | 51161629000008 | Cettec 10 Mg Tab | 1 | รับประทานตามแพทย์สั่ง กลืนพร้อมน้ำ | Take as prescribed; swallow with water. | (not set) |
| 643 | 51161630000002 | Chlorpheniramine 2 mg/5 mL SYRUP 60 mL | 1 | (ทานยานี้อาจง่วงนอน) แก้แพ้-แก้คัน-ลดน้ำมูก | (It May Cause Drowsiness) For Allergy-Itching-Runny Nose | missing |
| 644 | 51161630000003 | Chlorpheniramine 10 mg/mL INJ Amp | 1 | IV push(undiluted), IM, SC | IV push(undiluted), IM, SC | missing |
| 645 | 51161632000001 | Cyproheptadine 4 mg TABLET | 1 | -อาจง่วงนอน | -May cause drowsiness | missing |
| 646 | 51161633000001 | Aerius 5 Mg Tab | 1 | แก้แพ้ แก้คัน ลดน้ำมูก | For allergy and  runny nose | missing |
| 647 | 51161633000002 | Aerius Oral Solution 60 Ml | 1 | แก้แพ้ แก้คัน ลดน้ำมูก | For allergy  runny nose | missing |
| 648 | 51161633000003 | Desloratadine 5 mg TABLET | 1 | แก้แพ้ แก้คัน ลดน้ำมูก | For allergy and  runny nose | missing |
| 649 | 51161633000005 | Desloratadine 0.5 mg/mL SYRUP 60 mL | 1 | แก้แพ้ แก้คัน ลดน้ำมูก | For allergy  runny nose | missing |
| 650 | 51161635000005 | Diphenhydramine (50 mg) TABLET(ยานอกบัญชี) | 1 | (อาจทำให้ง่วงนอน) แก้แพ้-แก้คัน-ลดน้ำมูก | (It may cause drowsiness) | missing |
| 651 | 51161637000001 | Hydroxyzine 10 mg TABLET | 1 | (รับประทานยานี้แล้วอาจง่วงนอน) แก้แพ้-แก้คัน-ลดน้ำมูก | (It May Cause Drowsiness) For Allergy-Itching-Runny Nose | missing |
| 652 | 51161637000003 | Hydroxyzine 25 mg TABLET | 1 | แก้แพ้-แก้คัน-ลดน้ำมูก (รับประทานยานี้แล้วอาจง่วงนอน) | For Allergy-Itching-Runny Nose (It May Cause Drowsiness) | missing |
| 653 | 51161637000007 | Hydroxyzine Syr 60 Ml Bot | 1 | ยาแก้แพ้,แก้คัน,ลดน้ำมูก รับประทานยานี้แล้วอาจง่วงนอน | For allery,itching.runny nose It May Cause Drowsiness | missing |
| 654 | 51161638000002 | Ketotifen (1Mg/5Ml) Syr 60 Ml Bot | 1 | ยาแก้แพ้ ยาต่อต้านสารก่อภูมิแพ้ (รับประทานยานี้แล้วอาจง่วงนอน) | Antihistamine $ Antiallergics (May Cause Drowsiness) | missing |
| 655 | 51161639000003 | PATADAY OPHTH SOLN 0.2 %(2.5 ML) | 1 | หยอดตาตามแพทย์สั่ง ห้ามปลายขวดสัมผัสตาหรือผิวหนัง | Instill as prescribed; do not let the dropper tip touch eye or skin. | missing |
| 656 | 51161654000001 | Xyzal 5 Mg Tab | 2 | (ทานยานี้แล้วอาจง่วงนอน) ยาแก้แพ้-แก้คัน-ลดน้ำมูก | ( It May Cause Drowsiness ) Antihistamine-Allergy-Runny Nose | (not set) |
| 657 | 51161654000002 | Levocetirizine 5 mg TABLET | 1 | (ทานยานี้แล้วอาจง่วงนอน) ยาแก้แพ้-แก้คัน-ลดน้ำมูก | ( It May Cause Drowsiness ) Antihistamine-Allergy-Runny Nose | missing |
| 658 | 51161701000001 | Fluimucil A 600 Mg Tab(ยานอกบัญชี) | 1 | (ยา 1 เม็ด ละลายน้ำ ครึ่ง แก้วแล้วดื่ม)  ยาละลายเสมหะ | (1 Tablet Dissolve 1/2 Glass Of water)  Mucolytic | (not set) |
| 659 | 51161701000002 | Flemex-Ac Od Eff. Tablet (600 Mg) | 1 | (ยา 1 เม็ด ละลายน้ำ ครึ่ง แก้วแล้วดื่ม)  ยาละลายเสมหะ | (1 Tablet Dissolve 1/2 Glass Of water)  Mucolytic | missing |
| 660 | 51161701000004 | Nac Long (10 Tab) Eff. Tab | 3 | (ยา 1 เม็ด ละลายน้ำ ครึ่ง แก้วแล้วดื่ม)  ยาละลายเสมหะ | (1 Tablet Dissolve 1/2 Glass Of water)  Mucolytic | missing |
| 661 | 51161701000012 | Fluimucil (300Mg/3Ml) Inj | 1 | IM or IV infusion dilution-D5W 200 ml stability 2-8C 7 days,Amp ที่เปิดแล้ว เก็บในตู้เย็นได้ 24hrs | IM or IV infusion dilution-D5W 200 ml stability 2-8C 7 days,Amp ที่เปิดแล้ว เก็บในตู้เย็นได้ 24hrs | missing |
| 662 | 51161701000018 | Fluimucil A 200 mg Granules | 1 | (1 ซองผสมน้ำ 1 แก้วแล้วดื่ม) ยาละลายเสมหะ | (1 Pack Mixed In 1 Glass Of Water) | missing |
| 663 | 51161703000001 | Rhinocort Aqua- 64 Mcg Nasal Spray (120 D) | 1 | ( ยาใชัภายนอก ห้ามรับประทาน ) เขย่าขวดก่อนใช้ | ( For External Use Only ) Shake well before use | (not set) |
| 664 | 51161703000007 | Pulmicort Turbuhaler-200 Mcg | 1 | สูดตามแพทย์สั่ง แล้วบ้วนปากและทิ้งน้ำหลังใช้ | Inhale as prescribed; rinse mouth and spit after use. | missing |
| 665 | 51161703000009 | Aeronide With Aerohaler 200 mcg/Dos200D(ยานอกบัญชี) | 1 | สูดตามแพทย์สั่ง แล้วบ้วนปากและทิ้งน้ำหลังใช้ | Inhale as prescribed; rinse mouth and spit after use. | missing |
| 666 | 51161703000013 | Pulmicort (500 Mcg/2Ml) Respule | 1 | สูดตามแพทย์สั่ง แล้วบ้วนปากและทิ้งน้ำหลังใช้ | Inhale as prescribed; rinse mouth and spit after use. | missing |
| 667 | 51161801000001 | Sodium Benzoate Powder | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 668 | 51161805000001 | Flemex (375 mg) Tablet | 1 | ยาละลายเสมหะ | Mucolytic | missing |
| 669 | 51161805000003 | Flemex Syr (250mg/5ml) 60 Ml | 1 | (เขย่าขวดก่อนรับประทาน)ยาละลายเสมหะ | (Shake Well Before Use) Mucolytic | missing |
| 670 | 51161805000004 | Carbocysteine 250 mg/5 mL SYRUP 60 mL | 1 | (เขย่าขวดก่อนรับประทาน)ยาละลายเสมหะ | (Shake Well Before Use) Mucolytic | missing |
| 671 | 51161805000006 | Flemex-""KIDS"" 100mg/5mL (60mL) Syr | 1 | (เขย่าขวดก่อนรับประทาน)ยาละลายเสมหะ | (Shake Well Before Use) Mucolytic | missing |
| 672 | 51161805000008 | fluiFORT (9 Gm/100 Ml) Syr 120 Ml | 1 | (เขย่าขวดก่อนรับประทาน)ยาละลายเสมหะ | (Shake Well Before Use) Mucolytic | missing |
| 673 | 51161808000002 | Dextromethorphan 15 mg TABLET | 1 | ยาแก้ไอ | For Cough | missing |
| 674 | 51161811000007 | Bromhexine HCl 8 mg TABLET | 1 | ยาละลายเสมหะ | Mucolytic | missing |
| 675 | 51161901000001 | Iliadin 0.025%Nasal Drops (10Ml) | 1 | ( เวลาคัดแน่นจมูก ) ไม่ควรใช้ติดต่อกันเกิน 5 วัน | ( When stuffy nose ) External Use Only,Do Not use more than 5 days. | missing |
| 676 | 51161901000003 | Iliadin Nasal Metered Spray 0.05% 10 Ml | 1 | ( เวลาคัดแน่นจมูก )  ไม่ควรใช้ติดต่อกันเกิน 5 วัน | ( When stuffy nose ) External Use Only, Do Not use more than 5 days. | missing |
| 677 | 51161901000005 | Oxymetazoline 0.025% Nasal DROP 10 mL | 1 | ใช้ตามตำแหน่งและขนาดที่แพทย์สั่ง ห้ามให้ปลายหลอดสัมผัสผิว | Use at the prescribed site/dose; keep dropper tip from touching surfaces. | missing |
| 678 | 51161903000001 | Otrivin Md Nasal Spray 0.1% (10 Ml) | 1 | ( เวลาคัดแน่นจมูก ) ไม่ควรใช้ติดต่อกันเกิน 5 วัน | ( When stuffy nose ) External Use Only,Do Not use more than 5 days. | missing |
| 679 | 51161903000002 | Otrivin Md NasalSpray Child 0.05% (10mL) | 1 | ( เวลาคัดแน่นจมูก ) ไม่ควรใช้ติดต่อกันเกิน 5 วัน | ( When stuffy nose ) External Use Only,Do Not use more than 5 days. | missing |
| 680 | 51162700150000 | Ryaltris (600/25 mcg) Nasal SPRAY(240 D)(ยานอกบัญชี) | 1 | สำหรับการใช้ครั้งแรก ให้พ่นยาทิ้งก่อน 6 ครั้ง ,(ยาใชัภายนอก ห้ามรับประทาน) เขย่าขวดก่อนใช้ | The first time: spray in the air (away from you) 6 times ,(For External Use Only) Shake well before use | missing |
| 681 | 51171503000002 | M.O.M Suspension (240 Ml) | 1 | (เขย่าขวดก่อนทานยา)   ยาระบาย | ( Shake Well Before Use )  For Constipation | missing |
| 682 | 51171505000001 | Simethicone 80 mg TABLET (Air-X) | 1 | (เคี้ยวให้ละเอียดก่อนกลืน) ยาขับลม แก้ท้องอืด | (Chew before swallow) Antiflatulent | missing |
| 683 | 51171505000007 | Air-x 40 mg/0.6 mL Oral DROP 15 mL | 1 | (เขย่าขวดก่อนรับประทานยา) ยาขับลม-แก้ท้องอืด-แน่นท้อง | (Shake Well Before Use) Antiflatulence | missing |
| 684 | 51171605000001 | Duphalac  Syr 100 Ml | 1 | (เขย่าขวดก่อนรับประทานยา) ยาระบาย | (Shake Well Before Use)  Laxative | missing |
| 685 | 51171606000004 | Magnesium sulfate 50% 1 g/2 mL INJ Amp | 2 | 1 amp = 1 gram = 8.1 mEq = 4 mmole | 1 amp = 1 gram = 8.1 mEq = 4 mmole | missing |
| 686 | 51171607000003 | Fybogel Granules | 1 | (1 ซองผสมน้ำ 1 แก้ว ทานยาแล้ว ดื่มน้ำตามมาก ๆ) | (1 pack mixed 1 glass of water then drink a lot of water) | missing |
| 687 | 51171607000005 | Mucilin POWDER 5 g Sachet | 1 | (1 ซองผสมน้ำ 1 แก้ว ทานยาแล้ว ดื่มน้ำตามมาก ๆ) | (1 pack mixed 1 glass of water then drink a lot of water) | missing |
| 688 | 51171607000012 | Modgut Probiotics Good Night 3 g (30'S) | 1 | รับประทานตามฉลากหรือคำแนะนำของแพทย์/เภสัชกร | Take as labeled or as advised by your clinician. | missing |
| 689 | 51171607000015 | Modgut Probiotics Balance&lt;(&gt;&amp;&lt;)&gt;Harmony (30'S) | 1 | ผลิตภัณฑ์เสริมอาหารที่มีจุลินทรีย์โพรไบโอติกส์ (หลีกเลี่ยงเก็บในที่ร้อน) | Dietary supplement product | missing |
| 690 | 51171607000015 | Modgut Probiotics Balance&lt;(&gt;&amp;&lt;)&gt;Harmony (30'S) | 2 | ฉีกซองเทเข้าปากแล้วดื่มน้ำ 1-2 แก้ว ตาม ก่อนอาหาร 15-30 นาที | pour directly into mouth, then follow with water 1-2 glass, Before meal 15-30 min | missing |
| 691 | 51171608000004 | Glycerine Pure Liquid (Ml) | 1 | ใช้ตามฉลากหรือคำแนะนำของแพทย์/เภสัชกร | Use as labeled or as advised by your clinician. | missing |
| 692 | 51171610000004 | Senokot Tab | 1 | ยาระบาย | For Constipation | missing |
| 693 | 51171617000001 | Castor Oil 30 Ml(ยานอกบัญชี) | 1 | (เขย่าขวดก่อนทานยา) ยาถ่าย | Laxative | missing |
| 694 | 51171628000002 | Di-Potassium Hydrogen Phosphate (Gm) | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 695 | 51171628000003 | Potassium Di Hydrogen Phosphate Powder | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 696 | 51171628000009 | Sodium Dihydrogen Phosphate | 1 | สำหรับเตรียมยา/ใช้ทางคลินิกโดยบุคลากรทางการแพทย์ | For compounding/clinical use by healthcare professionals. | missing |
| 697 | 51171631000001 | Forlax Sachet 10 Gm | 1 | ( 1 ซองละลายน้ำ 1 แก้ว )   ยาระบาย | (Mix 1 pack A Glass Of Water)  Laxative | missing |
| 698 | 51171631000003 | Niflec | 1 | 1 ซองละลายน้ำ 2 ลิตร - ดื่มให้หมดภายใน 2 ชั่วโมง | 1 pack mix with 2 liter of water - take within 2 hours | (not set) |
| 699 | 51171707000001 | Gastro-Bismol 524 mg TABLET | 1 | (ทานยานี้อุจจาระอาจเป็นสีดำ)  ยารักษาแผลในกระเพาะ | (Black Stool May Occur) | missing |
| 700 | 51171709000003 | Bioflor 250 Mg Pack | 1 | ผสมในน้ำหรือน้ำหวาน,ห้ามผสมน้ำร้อน | Mix with water or syrup ,Do not mix with hot water | missing |
| 701 | 51171800000001 | Acofide 100 mg TABLET | 1 | การรักษาอาการแน่นท้อง ท้องอืด อาหารไม่ย่อย หลังทานอาจมีอาการถ่ายเหลว | Treatment of stomach tightness, flatulence, indigestion. After taking, may have diarrhea. | missing |
| 702 | 51171804000001 | Ondanzetron 8 mg INJ Amp | 3 | Administration-IM or IV push &gt;2-5 mins or IV infusion&gt;15 mins,Dilution-Nss 50 ml stability 25C 7days | Administration-IM or IV push &gt;2-5 mins or IV infusion&gt;15 mins,Dilution-Nss 50 ml stability 25C 7days | missing |
| 703 | 51171806000001 | Metoclopramide 10 mg TABLET | 1 | (ทานก่อนอาหารครึ่งชั่วโมง) ยาแก้คลื่นไส้ | Take Half An Hour Before Meal)  For Nausea And Vommiting | missing |
| 704 | 51171807000002 | Stugeron 25 Mg Tab | 1 | แก้มึนเวียนศีรษะ ทานยาแล้วอาจง่วงนอน | For Dizziness May cause drowsiness | missing |
| 705 | 51171820000002 | Dramamine 50 Mg Tab | 1 | แก้เวียนศีรษะ- คลื่นไส้ อาเจียน- อาจง่วงนอน | (For Motion Sickness-Vertigo)May cause drowsiness | missing |
| 706 | 51171820000003 | Dimenhydrinate 50 mg/mL INJ Amp | 1 | IM(undilute),IV over 2 mins.(dilute with Nss 10 ml stability 25C 10 days) | IM(undilute),IV over 2 mins.(dilute with Nss 10 ml stability 25C 10 days) | missing |
| 707 | 51171821000005 | Aprepitant (125/80 mg) CAPSULE (3'S)(ยานอกบัญชี) | 1 | ยาป้องกันอาการคลื่นไส้และอาเจียน หลังทานอาจมีปวดศีรษะ, ปวดท้อง | — | missing |
| 708 | 51171904000001 | Ranitidine 150 Mg Tab | 1 | ยายับยั้งการหลั่งกรด  แก้ผื่นคัน-ลมพิษ | Inihibit Acid Secretion   For Itching - Allergy | missing |
| 709 | 51171904000006 | Ranitidine Inj(50 Mg/2 Ml)Amp | 2 | IM(undilute)/ IV push(dilute with Nss to 20 ml) over 5mins,IV infusion (dilute to100 ml) over 15-20mins stability 48hrs | M(undilute)/ IV push(dilute with Nss to 20 ml) over 5mins,IV infusion (dilute to100 ml) over 15-20mins stability 48hrs | missing |
| 710 | 51171906000002 | Prevacid Fdt 15 Mg Tab | 1 | ยายับยั้งการหลั่งกรด (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.), ห้ามบดหรือเคี้ยวเม็ดยา | (To inhibit acid secretion) (Take 1 hour before meals or 2 hours after meals) Do Not Chew or Crush | missing |
| 711 | 51171906000003 | Prevacid Fdt-30 Mg Tab | 1 | ยายับยั้งการหลั่งกรด (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.),ห้ามบดหรือเคี้ยวเม็ดยา | (To inhibit acid secretion) (Take 1 hour before meals or 2 hours after meals) Do Not Chew or Crush | missing |
| 712 | 51171906000004 | Prevacid Iv Inj (30 Mg) Vial | 2 | Use Within 1 Hr After Reconstitution with NSS,D5W Stability After Dilution: D5W 5Hrs,NSS 12Hrs | Use Within 1 Hr After Reconstitution with NSS,D5W Stability After Dilution: D5W 5Hrs,NSS 12Hrs | missing |
| 713 | 51171907000004 | Chlordiazepoxide/Clidinium (5/2.5 mg)CAP | 1 | รับประทานตามแพทย์สั่ง กลืนทั้งแคปซูลพร้อมน้ำ | Take as prescribed; swallow the capsule whole with water. | missing |
| 714 | 51171909000001 | Omeprazole 20 mg CAPSULE | 1 | ยายับยั้งการหลั่งกรด (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | To inhibit acid secretion (Take 1 hour before meals or 2 hours after meals) | missing |
| 715 | 51171909000004 | Omeprazole 40 mg INJ Vial | 1 | Reconstitution-Diluent in package stability 2-8C 4hrs.,Slow IV over 2.5 min | Reconstitution-Diluent in package stability 2-8C 4hrs.,Slow IV over 2.5 min | missing |
| 716 | 51171909000006 | Omeprazole 20 Mg Cap(Omesec) | 1 | รับประทานก่อนอาหาร กลืนทั้งแคปซูล ห้ามบด/เคี้ยว | Take before a meal; swallow capsule whole. Do not crush or chew. | missing |
| 717 | 51171909000009 | Omeprazole CAPSULE (20 mg) (SSO) | 1 | รับประทานก่อนอาหาร กลืนทั้งแคปซูล ห้ามบด/เคี้ยว | Take before a meal; swallow capsule whole. Do not crush or chew. | missing |
| 718 | 51171913000002 | Nexium 40 Mg Tab | 1 | ยายับยั้งการหลั่งกรด ห้ามบดหรือเคี้ยวเม็ดยา (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | To inhibit acid secretion, Do Not Chew or Crush (Take 1 hour before meals or 2 hours after meals) | missing |
| 719 | 51171913000003 | Nexium 40 Mg Inj | 2 | Reconstitution-NSS 5 ml stability 2-8C 12hrs for IV over 3 mins,Dilution-NSS 100 ml stability2-8C 12 hrs for IV infuse | Reconstitution-NSS 5 ml stability 2-8C 12hrs for IV over 3 mins,Dilution-NSS 100 ml stability2-8C 12 hrs for IV infuse | missing |
| 720 | 51171915000002 | Controloc 40 Mg Tab | 1 | ยายับยั้งการหลั่งกรด (ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา) (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | Inhibit Acid Secretion  (Do Not Chew or Crush) (Take 1 hour before meals or 2 hours after meals) | missing |
| 721 | 51171916000001 | Pariet 20 Mg Tab | 1 | ยายับยั้งการหลั่งกรด ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา (ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | Inhibit Acid Secretion, Do Not Chew or Crush (Take 1 hour before meals or 2 hours after meals) | missing |
| 722 | 51171916000003 | Rabeprazole 20 mg TABLET | 1 | ยายับยั้งการหลั่งกรด ห้ามหักแบ่งหรือบดเคี้ยวเม็ดยา(ควรทานก่อนอาหาร 1 ชม. หรือ หลังอาหาร 2 ชม.) | Inhibit Acid Secretion, Do Not Chew or Crush (Take 1 hour before meals or 2 hours after meals) | missing |
| 723 | 51171923000001 | Hidrasec Capsule (100 Mg) | 1 | ทานเวลาท้องเสีย  ( ไม่ควรรับประทานเกินวันละ4เม็ด ) | For Diarrhea   ( Don't Take More than 4 tablets Per Day ) | missing |
| 724 | 51171925000003 | Gaslon N OD (4 mg) TABLET | 1 | ยารักษาแผลในกระเพาะอาหาร | Antiulcerants | missing |
| 725 | 51171926000001 | Renvela Tablet (800 Mg)(ยานอกบัญชี) | 1 | ห้ามบดหรือทําให้เม็ดยาแตก | should not be crushed | missing |
| 726 | 51171926000001 | Renvela Tablet (800 Mg)(ยานอกบัญชี) | 2 | รับประทานก่อนยาอื่น 1 ชัวโมง หรือหลังจากยาอื่น 3 ชัวโมง | — | missing |
| 727 | 51171926000003 | Renvela Powder SACHET (0.8 g)(ยานอกบัญชี) | 1 | รับประทานพร้อมมื้ออาหารตามแพทย์สั่ง | Take with meals as prescribed. | missing |
| 728 | 51171926000005 | Sevelamer 800 mg TABLET | 1 | รับประทานพร้อมมื้ออาหารตามแพทย์สั่ง | Take with meals as prescribed. | missing |
| 729 | 51172101000002 | Colofac  135 Mg Tab | 1 | (ควรทานก่อนอาหาร ครึ่งชั่วโมง) | (Take Half An Hour Before Meal) | missing |
| 730 | 51172107000005 | Hyoscine 20 mg/mL INJ Amp | 1 | SC, IM or slow IV | SC, IM or slow IV | missing |
| 731 | 51172107000007 | Hyoscine 1 mg/mL SYRUP 30 mL | 2 | แก้ปวดท้อง | Antispasmodic | missing |
| 732 | 51181504000003 | Amaryl 2 Mg Tab | 1 | (ทานยาก่อนอาหาร 15 นาที) ยารักษาเบาหวาน | (Take 15 minutes Before Meal)  Antidiabetic | missing |
| 733 | 51181504000004 | Glimepiride 3 mg TABLET | 1 | ระวังน้ำตาลต่ำ เช่น มือสั่น เหงื่อออก ใจสั่น ควรพกลูกอมหรือน้ำหวาน | Watch for low sugar: shaking, sweating, palpitations; carry fast-acting sugar. | missing |
| 734 | 51181504000006 | Amaryl Tablet (4 Mg)(ยานอกบัญชี) | 1 | ระวังน้ำตาลต่ำ เช่น มือสั่น เหงื่อออก ใจสั่น ควรพกลูกอมหรือน้ำหวาน | Watch for low sugar: shaking, sweating, palpitations; carry fast-acting sugar. | missing |
| 735 | 51181505000001 | Glipizide 5 mg TABLET | 2 | ยาเบาหวาน ทานก่อนอาหารครึ่งชั่วโมง | Antidiabetic take half an hour before meal | missing |
| 736 | 51181505000002 | Minidiab 5 Mg Tab | 2 | ยาเบาหวาน ทานก่อนอาหารครึ่งชั่วโมง | Antidiabetic take half an hour before meal | missing |
| 737 | 51181506000004 | Novorapid Flexpen (300 Units/3Ml) | 2 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง,เปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ไม่เกิน 4 สัปดาห์ | Kept in a Refrigerator (Not freeze), After opened  keep in room temperature not more than 4 weeks | missing |
| 738 | 51181506000005 | Novorapid Penfill (300 Unit/3 Ml) | 2 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง,เปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ไม่เกิน 4 สัปดาห์ | Kept in a Refrigerator (Not freeze), After opened  keep in room temperature not more than 4 weeks | missing |
| 739 | 51181506000017 | Levemir  Flexpen(300 Unit/3 Ml) (ยานอกบัญชี) | 2 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง,เปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ไม่เกิน 4 สัปดาห์ | Kept in a Refrigerator (Not freeze), After opened  keep in room temperature not more than 4 weeks | missing |
| 740 | 51181506000029 | Humapen Set | 1 | อุปกรณ์ฉีดอินซูลิน ใช้ตามวิธีที่บุคลากรทางการแพทย์สอน | Insulin injection device; use as instructed by healthcare staff. | missing |
| 741 | 51181506000034 | Humulin N INJ (Unit) | 2 | เก็บไว้ในตู้เย็น ห้ามแช่แข็ง,เปิดใช้แล้วเก็บที่อุณหภูมิห้องได้ไม่เกิน 4 สัปดาห์ | Kept in a Refrigerator (Not freeze), After opened  keep in room temperature not more than 4 weeks | missing |
| 742 | 51181509000003 | Diamicron Mr Tablet(60 Mg) | 1 | ระวังน้ำตาลต่ำ เช่น มือสั่น เหงื่อออก ใจสั่น ควรพกลูกอมหรือน้ำหวาน | Watch for low sugar: shaking, sweating, palpitations; carry fast-acting sugar. | missing |
| 743 | 51181517000004 | Glucophage 850 Mg Tab | 1 | ยาเบาหวาน  (ไม่ควรดื่มแอลกอฮอล์ขณะทานยานี้) | (Antidiabetic) (Do not drink alcoholic beverage during treatment period) | missing |
| 744 | 51181517000008 | Xigduo XR TABLET (10/1000 mg) | 1 | ปัสสาวะบ่อยได้ ดื่มน้ำให้พอ หากแสบขัดหรือคันอวัยวะเพศ ให้พบแพทย์ | Urination may increase; stay hydrated and report urinary/genital symptoms. | missing |
| 745 | 51181601000001 | Eltroxin 100 Mcg Tab | 1 | กินตอนท้องว่าง ก่อนอาหารเช้า 30–60 นาที เว้นธาตุเหล็ก/แคลเซียมอย่างน้อย 4 ชม. | Take fasting 30–60 min before breakfast; separate iron/calcium by at least 4 h. | missing |
| 746 | 51181601000002 | Euthyrox 50 Mcg Tab | 1 | กินตอนท้องว่าง ก่อนอาหารเช้า 30–60 นาที เว้นธาตุเหล็ก/แคลเซียมอย่างน้อย 4 ชม. | Take fasting 30–60 min before breakfast; separate iron/calcium by at least 4 h. | missing |
| 747 | 51181601000005 | Levothyroxine 100 mcg TABLET | 1 | กินตอนท้องว่าง ก่อนอาหารเช้า 30–60 นาที เว้นธาตุเหล็ก/แคลเซียมอย่างน้อย 4 ชม. | Take fasting 30–60 min before breakfast; separate iron/calcium by at least 4 h. | missing |
| 748 | 51181605000002 | Tapazole 5 Mg Tab | 1 | D       ยารักษาโรคไทรอยด์ | D     Anti-thyroid Drug | missing |
| 749 | 51181606000001 | Propylthiouracil 50 mg TABLET | 1 | D         ยารักษาโรคธัยรอยด์ | D       Thyroid Drug | missing |
| 750 | 51181704000003 | Dexamethasone 4 mg TABLET | 1 | รับประทานหลังอาหารทันที | Take Immediately After Meals | missing |
| 751 | 51181704000008 | Dexamethasone 0.5 mg TABLET | 1 | กินพร้อมอาหาร หากใช้ต่อเนื่องนาน ห้ามหยุดยาเองทันที | Take with food; do not stop suddenly after prolonged use unless advised. | missing |
| 752 | 51181704000013 | Dexamethasone 0.5 mg/5 mL ELIXIR 60 mL(ยานอกบัญชี) | 1 | กินพร้อมอาหาร หากใช้ต่อเนื่องนาน ห้ามหยุดยาเองทันที | Take with food; do not stop suddenly after prolonged use unless advised. | missing |
| 753 | 51181706000010 | Hydrocortisone 10 mg TABLET(ยานอกบัญชี) | 1 | ยาเสตียรอยด์ (รับประทานยาตามคำสั่งแพทย์ยาเคร่งครัด) | Steroid medication (Take the medication strictly as prescribed by your doctor). | missing |
| 754 | 51181708000001 | Prednisolone 5 mg TABLET | 1 | (ยาลดการอักเสบ รับประทานหลังอาหารทันที) | (Antiinflammation, Take After Meal Immediately ) | missing |
| 755 | 51181714000001 | Dermatop Cream  5Gm | 1 | ทาบางๆ บริเวณที่เป็น ( ยาใชัภายนอก ห้ามรับประทาน ) | Apply thinly on affected area ( For External Use Only ) | missing |
| 756 | 51181722000001 | Avamys NasalSpray (27.5 Mcg/D)(120Doses) | 1 | สำหรับการใช้ครั้งแรก ให้พ่นยาทิ้งก่อน 6 ครั้ง ,(ยาใชัภายนอก ห้ามรับประทาน) เขย่าขวดก่อนใช้ | The first time: spray in the air (away from you) 6 times ,(For External Use Only) Shake well before use | missing |
| 757 | 51181722000002 | Avamys NasalSpray (27.5 Mcg/D)(60 Doses) | 1 | สำหรับการใช้ครั้งแรก ให้พ่นยาทิ้งก่อน 6 ครั้ง ,(ยาใชัภายนอก ห้ามรับประทาน) เขย่าขวดก่อนใช้ | The first time: spray in the air (away from you) 6 times ,(For External Use Only) Shake well before use | missing |
| 758 | 51181722000009 | Dymista Nasal Spray (17 mL) | 1 | สำหรับการใช้ครั้งแรก ให้พ่นยาทิ้งก่อน 6 ครั้ง ,(ยาใชัภายนอก ห้ามรับประทาน) เขย่าขวดก่อนใช้ | The first time: spray in the air (away from you) 6 times ,(For External Use Only) Shake well before use | missing |
| 759 | 51181730000001 | Pred-Forte Eye Drops | 1 | (เขย่าขวดก่อนใช้ยา) ไม่เก็บยาไว้เกิน 1 เดือน หลังเปิดขวดใช้แล้ว | (Shake Well Before Use)(Do Not Use After Opening 1 Month) | missing |
| 760 | 51181731000025 | Triamcinolone 0.1% Oral PASTE 1 g | 1 | ใช้ในช่องปากตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use in the mouth as prescribed; wash hands before and after use. | missing |
| 761 | 51181742000008 | Dermovate Cream 5 Gm | 1 | ทาบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area as prescribed; external use only. | (not set) |
| 762 | 51181742000013 | Clobetasol 0.05% Scalp Application 30 mL | 1 | ทาบางๆ ที่หนังศีรษะตามแพทย์สั่ง หลีกเลี่ยงใบหน้าและดวงตา | Apply thinly to scalp as prescribed; avoid face and eyes. | missing |
| 763 | 51181751000003 | Prednisolone 5 mg/5 mL SYRUP 60 mL | 1 | (ยาลดการอักเสบ รับประทานหลังอาหารทันที) | (Antiinflammation, Take After Meal Immediately ) | missing |
| 764 | 51181751000004 | Prednisolone SYR (0.5 mg/ml)(60 ml) | 1 | กินพร้อมอาหาร หากใช้ต่อเนื่องนาน ห้ามหยุดยาเองทันที | Take with food; do not stop suddenly after prolonged use unless advised. | missing |
| 765 | 51181751000006 | Prednisolone 1 mg/mL SYRUP 60 mL | 1 | กินพร้อมอาหาร หากใช้ต่อเนื่องนาน ห้ามหยุดยาเองทันที | Take with food; do not stop suddenly after prolonged use unless advised. | missing |
| 766 | 51181754000005 | diproTOP Oint 5 Gm | 1 | ทาบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area; external use only. | missing |
| 767 | 51181805000001 | Postinor-2 Tablet(0.75 Mg)(2'S) | 1 | รับประทานโดยเร็วที่สุดหลังมีเพศสัมพันธ์ที่ไม่ได้ป้องกัน | Take as soon as possible after unprotected sex. | missing |
| 768 | 51181805000003 | Mirena | 1 | ใส่และถอดโดยบุคลากรทางการแพทย์ตามกำหนด | Insertion and removal must be done by healthcare professionals. | missing |
| 769 | 51181805000007 | Levonorgestrel 1.5 mg TABLET | 1 | รับประทานโดยเร็วที่สุดหลังมีเพศสัมพันธ์ที่ไม่ได้ป้องกัน | Take as soon as possible after unprotected sex. | missing |
| 770 | 51181811000001 | Marvelon Tab (21'S) | 1 | รับประทานวันละครั้งเวลาเดิมทุกวัน ตามลำดับบนแผงยา | Take once daily at the same time, following the pack order. | missing |
| 771 | 51181811000003 | Mercilon Tab (21'S) | 1 | ทานหมดแผงแล้วเว้น 7 วัน ก่อนเริ่มแผงใหม่ ) | - | missing |
| 772 | 51181813000002 | Estrofem 2 Mg Tab(ยานอกบัญชี) | 1 | X | X | missing |
| 773 | 51181813000003 | Progynova 1 Mg Tab (28'S) | 1 | X | X | missing |
| 774 | 51181813000004 | Progynova 2 Mg Tab (28'S)(ยานอกบัญชี) | 1 | X | X | missing |
| 775 | 51181813000006 | Oestrogel Gel 80 Gm(ยานอกบัญชี) | 3 | X 1 ช่วงวัด =2.5 กรัม (ยาใช้ภายนอก ห้ามรับประทาน) | X 1 measure = 2.5 gm ( For External Use Only ) | (not set) |
| 776 | 51181818000003 | Cyclogest 400 Mg Vag Suppo(ยานอกบัญชี) | 1 | ( ยาใช้ภายนอก ห้ามรับประทาน ) เก็บยาในที่เย็น | ( For external use only ) Keep in Refrigerator | missing |
| 777 | 51182001000003 | Finasteride TABLET (5 mg) | 1 | X | X | missing |
| 778 | 51182004000001 | Testoviron Depot (250 Mg/Ml) Inj(ยานอกบัญชี) | 1 | D | D | missing |
| 779 | 51182010000001 | Deca-Durabolin 25 Mg Inj | 2 | Deep IM Only | Deep IM Only | missing |
| 780 | 51182014000002 | Duodart (0.5/0.4mg) CAPSULE(ยานอกบัญชี) | 1 | รับประทาน30นาทีหลังอาหารมื้อเดิมทุกวัน กลืนทั้งแคปซูล | Take 30 min after the same meal each day; swallow capsule whole. | missing |
| 781 | 51182014000003 | Duodart CAPSULE (0.5mg/0.4mg) (30'S) | 1 | รับประทาน30นาทีหลังอาหารมื้อเดิมทุกวัน กลืนทั้งแคปซูล | Take 30 min after the same meal each day; swallow capsule whole. | missing |
| 782 | 51182014000005 | Dutasteride/Tamsulosin (0.5/0.4 mg) CAPSULE | 1 | รับประทาน30นาทีหลังอาหารมื้อเดิมทุกวัน กลืนทั้งแคปซูล | Take 30 min after the same meal each day; swallow capsule whole. | missing |
| 783 | 51182101000001 | Minirin (0.1 Mg) Tab(ยานอกบัญชี) | 2 | ยาลดการขับปัสสาวะ | antidiuretics | missing |
| 784 | 51182202000001 | Methylergometrine 0.2 mg/mL INJ Amp | 2 | Dilution -NSS (final conc. 0.2 mg/ml),Administration -IM preferable | Dilution -NSS (final conc. 0.2 mg/ml),Administration -IM preferable | missing |
| 785 | 51182304000001 | Sandostatin Inj (0.1 Mg/Ml) Amp | 2 | Kept In A Refrigerator. Dilution-0.5 mg/60 ml Nss,Administration-SC/IV bolus(undilute) continuousIV infusion(NSS) | Kept In A Refrigerator. Dilution-0.5 mg/60 ml Nss,Administration-SC/IV bolus(undilute) continuousIV infusion(NSS) | missing |
| 786 | 51182407000003 | Calcitonin 200 IU/D Nasal SPRAY (28 D)(ยานอกบัญชี) | 1 | เก็บไว้ในตู้เย็น | Kept in a Refrigerator. | missing |
| 787 | 51182415000002 | Aclasta Infusion ( 5 Mg/ 100 Ml) Vial(ยานอกบัญชี) | 1 | หยดเข้าหลอดเลือดดำช้าๆ (IV Infusion) | IV infusion | missing |
| 788 | 51182415000003 | Zoledronic Acid Inj(4 Mg/5 Ml)Vial(ยานอกบัญชี) | 1 | CrCl ≥35 mL/min: No dosage adjustment necessary. ,CrCl &lt;35 mL/min: Use is contraindicated | CrCl ≥35 mL/min: No dosage adjustment necessary. ,CrCl &lt;35 mL/min: Use is contraindicated | missing |
| 789 | 51191507000002 | Aldactone 25 Mg Tab | 1 | D | D | missing |
| 790 | 51191507000005 | Aldactone 100 Mg Tab | 1 | D | D | missing |
| 791 | 51191509000001 | Mannitol 20% (100 Ml) Infusion | 1 | 20% w/v 100 ml = mannitol 20 g. | 20% w/v 100 ml = mannitol 20 g. | missing |
| 792 | 51191509000002 | Mannitol 20% (250 Ml) Infusion | 1 | 20% w/v 250 ml = mannitol 50 g. | 20% w/v 250 ml = mannitol 50 g. | missing |
| 793 | 51191510000002 | Lasix 40 Mg Tab | 1 | ยาขับปัสสาวะ | Diuretics | missing |
| 794 | 51191510000004 | Lasix 500 Mg Tab | 1 | ยาขับปัสสาวะ | Diuretics | missing |
| 795 | 51191510000008 | Furosemide 20 mg/2 mL INJ Amp | 2 | Administration-IM,slow IV push 1-2 mins,IV infusion max rate 4 mg/ml,ถ้าต้องการเจือจางใช้ Nss และใช้สารละลายทันทีหลังเจือจาง | Administration-IM,slow IV push 1-2 mins,IV infusion max rate 4 mg/ml,ถ้าต้องการเจือจางใช้ Nss และใช้สารละลายทันทีหลังเจือจาง | missing |
| 796 | 51191510000010 | Lasix High Dose (250Mg/25Ml) Inj | 2 | Administration-IM,slow IV push 1-2 mins,IV infusion max rate 4 mg/ml,ถ้าต้องการเจือจางใช้ Nss และใช้สารละลายทันทีหลังเจ | Administration-IM,slow IV push 1-2 mins,IV infusion max rate 4 mg/ml,ถ้าต้องการเจือจางใช้ Nss และใช้สารละลายทันทีหลังเจ | missing |
| 797 | 51191601000001 | Glucose Powder (Gm) | 1 | ละลาย/ใช้ตามขนาดและวิธีที่แพทย์หรือเภสัชกรแนะนำ | Dissolve/use in the dose and manner advised by your clinician. | missing |
| 798 | 51191601000004 | Glucose 50% Inj (25 G/50Ml) Vial | 2 | slow IV injection (3 to 5 minutes). NEVER BY IM OR SC INJECTION. | slow IV injection (3 to 5 minutes). NEVER BY IM OR SC INJECTION. | missing |
| 799 | 51191601000037 | Dextrose anhydrous POWDER (25 g) | 1 | ละลาย/ใช้ตามขนาดและวิธีที่แพทย์หรือเภสัชกรแนะนำ | Dissolve/use in the dose and manner advised by your clinician. | missing |
| 800 | 51191602000010 | NaCl 3% (P) INJ 500 mL | 1 | 0.51 mEq/ml | 0.51 mEq/ml | missing |
| 801 | 51191603000030 | Kabiven  Peripheral 1,400 Kcal (1,920 Ml) | 2 | Kabiven Pl (1400 kcal) peripheral line (1920 mL) | Kabiven Pl (1400 kcal) peripheral line (1920 mL) | missing |
| 802 | 51191603000035 | Smofkabiven Central Infusion 1100 Kcal (986 Ml)(ยานอกบัญชี) | 2 | Smofkabiven Central Infusion 1100 Kcal (986 Ml) | Smofkabiven Central Infusion 1100 Kcal (986 Ml) | missing |
| 803 | 51191603000036 | Smofkabiven Peripheral Infusion 1300 Kcal (1904 Ml)(ยานอกบัญชี) | 2 | Smofkabiven Peripheral Infusion 1300 Kcal (1904 Ml) | Smofkabiven Peripheral Infusion 1300 Kcal (1904 Ml) | missing |
| 804 | 51191603000037 | Smofkabiven Central Infusion 1600 Kcal (1477 Ml)(ยานอกบัญชี) | 2 | Smofkabiven Central Infusion 1600 Kcal (1477 Ml) | Smofkabiven Central Infusion 1600 Kcal (1477 Ml) | missing |
| 805 | 51191704000002 | Infanolyte Soln 500Ml | 1 | ( ขวดที่เปิดแล้ว ใช้ให้หมดภายใน 24 ชั่วโมง ) | ( Use With In 24 Hours After Opening ) | missing |
| 806 | 51191802000006 | Kcl 10%(20Meq/15Ml) Bot60Ml | 1 | เจือจางก่อนดื่ม รับประทานพร้อมหรือหลังอาหารตามแพทย์สั่ง | Dilute before drinking; take with or after food as prescribed. | missing |
| 807 | 51191802000028 | Potassium Chloride Inj (20 Meq/10Ml) Amp | 2 | ห้าม IV PUSH | DO NOT IV PUSH | missing |
| 808 | 51191900000095 | Mct Oil (Waglinol)( Ml)  (ยานอกบัญชี) | 1 | ตวงตามขนาดที่กำหนด ใช้ตามคำแนะนำด้านโภชนาการ | Measure the directed amount; use as advised by your dietitian. | missing |
| 809 | 51191900000105 | Personalize Supplement Set | 1 | ใช้ตามรายการและคำแนะนำเฉพาะที่ได้รับ | Use according to your personalized instructions. | missing |
| 810 | 51191900000333 | BWC VitaWell POWDER 10 g (10'S) | 1 | ผลิตภัณฑ์เสริมอาหาร ประกอบด้วยใยอาหารจากสารสกัดธรรมชาติ | Dietary supplement product | missing |
| 811 | 51191900000333 | BWC VitaWell POWDER 10 g (10'S) | 2 | ผสมน้ำ 150 มิลลิลิตร | mix with water 150 mL | missing |
| 812 | 51191900000374 | BWC Silver Nite CAPSULE (30'S) | 1 | เพิ่มคุณภาพการนอนหลับ | Dietary supplement product | missing |
| 813 | 51191900000375 | BWC Imuna CAPSULE (30'S) | 1 | เสริมสร้างภูมิคุ้มกัน | Dietary supplement product | missing |
| 814 | 51191900000399 | Crenus DHA 200 mg soft CAPSULE(ยานอกบัญชี) | 1 | ผลิตภัณฑ์อาหารเสริมดีเอชเอ, ทานเป็นประจำทุกวัน | Dietary supplement product | missing |
| 815 | 51191905000022 | Multivitamins TABLET | 1 | วิตามินรวม | Multi-Vitamin | missing |
| 816 | 51191905000030 | Obimin-Az Tab | 1 | ทานยานี้อุจจาระอาจเป็นสีดำ , ไม่ทานพร้อมนม ยาลดกรด แคลเซียม | Black Stool May Occur, Don't Take With Milk Antacid Calcium | missing |
| 817 | 51191905000064 | Vitamin C 500 mg TABLET | 1 | (เก็บยาให้พ้นแสงหรือที่ร้อนจัด)  วิตามินซี | (Protect From Light And Heat) Vitamin C | missing |
| 818 | 51191905000069 | Vitalux Plus Tr | 1 | รับประทานตามฉลากหรือคำแนะนำของแพทย์/เภสัชกร | Take as labeled or as advised by your clinician. | missing |
| 819 | 51191905000070 | Vitamin C Takeda 100 Mg Tab | 1 | (เก็บยาให้พ้นแสงหรือที่ร้อนจัด)  วิตามินซี | (Protect From Light And Heat) Vitamin C | missing |
| 820 | 51191905000071 | Z-Bec Tab (ยานอกบัญชี) | 1 | ดื่มน้ำตามมากๆ | Drink a lot of water | missing |
| 821 | 51191905000079 | Munti-Vim DROP 15 mL | 1 | วิตามิน (เก็บไว้ในตู้เย็น) | Multivitamin (Kept in a Refrigerator ) | missing |
| 822 | 51191905000089 | Seven Seas Mtv +Lysine Syrup (100 Ml) | 1 | รับประทานยาก่อนอาหาร | Take before meal | missing |
| 823 | 51191905000094 | Vitamin K1 1 mg/0.5 mL INJ Amp | 1 | IV push ช้าๆ ( &gt; 30 วินาที) IM oral | IV push ช้าๆ ( &gt; 30 วินาที) IM oral | missing |
| 824 | 51191905000104 | Vitamin C  (500 Mg/2 Ml) Inj | 1 | (เก็บยาให้พ้นแสงหรือที่ร้อนจัด)  วิตะมินซี,  ห้ามผสมในสารละลายที่มี bicarbonate เป็นส่วนประกอบ | (Protect From Light And Heat), Do not mix with bicarbonate-containing solutions | missing |
| 825 | 51191905000107 | Cernevit(Mtv) Inj. | 1 | ห้ามผสมในสารละลายที่มี bicarbonate เป็นส่วนประกอบ | Do not mix with bicarbonate-containing solutions | missing |
| 826 | 51191906000002 | Electrolyte Ped Orange POWDER (ORS)  3.3 g | 1 | 1 ซองละลายน้ำ 1 แก้ว (150 ซีซี) หลังผสมควรใช้ภายใน 24 ชั่วโมง, (ไม่ควรดื่มเกินวันละ 4 ซอง) | Mix 1 pack in a glass of water(150 ml) After Dissolved, Use Within 24 Hours (Not more than 4 packs/day) | (not set) |
| 827 | 51191906000003 | Electrolyte Orange POWDER (ORS) 4.2 g | 1 | ละลายทั้งซองในน้ำตามปริมาตรบนฉลาก ห้ามชงเข้ม/เจือจางเกิน | Dissolve the full sachet in the labeled water volume; do not alter dilution. | missing |
| 828 | 51191906000011 | Electrolyte Powder (oreda) Orange (16.5 g) | 1 | ละลายทั้งซองในน้ำตามปริมาตรบนฉลาก ห้ามชงเข้ม/เจือจางเกิน | Dissolve the full sachet in the labeled water volume; do not alter dilution. | (not set) |
| 829 | 51191908000001 | Xenical 120 Mg Cap(ยานอกบัญชี) | 1 | รับประทานพร้อมหรือภายใน1ชม.หลังมื้อที่มีไขมัน; ข้ามได้ถ้าไม่มีไขมัน | Take with/within 1 h after a fat-containing meal; skip if no fat. | missing |
| 830 | 51201502000001 | Cyclosporine 25 mg CAPSULE (ยานอกบัญชี) | 1 | ยากดภูมิคุ้มกัน หลังรับประทานอาจปวดศีรษะ  คลื่นไส้ อาเจียน | — | missing |
| 831 | 51201502000002 | Sandimmun-25 Cap(ยานอกบัญชี) | 1 | รับประทานเวลาเดิมทุกวัน ให้สัมพันธ์กับมื้ออาหารแบบเดิมเสมอ | Take at the same time daily, consistently with respect to meals. | missing |
| 832 | 51201502000004 | Sandimmun-100 Cap(ยานอกบัญชี) | 1 | รับประทานเวลาเดิมทุกวัน ให้สัมพันธ์กับมื้ออาหารแบบเดิมเสมอ | Take at the same time daily, consistently with respect to meals. | missing |
| 833 | 51201502000009 | Ikervis Eye Drop (0.3 mL)(30 Tube) | 1 | ไม่เก็บยาไว้เกิน 12 ชั่วโมงหลังเปิดหลอดใช้แล้ว | After Opening the cap ,should use within 12 hours | missing |
| 834 | 51201503000002 | Cellcept 500 Mg Cap(ยานอกบัญชี) | 1 | ท้องว่าง ก่อนอาหาร1ชม.หรือหลังอาหาร2ชม. กลืนทั้งแคปซูล/เม็ด | Take fasting: 1 h before or 2 h after food; swallow whole. | missing |
| 835 | 51201605000005 | Imojev Vaccine (0.5 mL | 1 | เก็บในตู้เย็น  หลังผสมต้องใช้ภายใน 1 ชั่วโมง | Keep in refrigerator | missing |
| 836 | 51201607000001 | Engerix-B (1 Ml) Inj | 2 | วัคซีนตับอักเสบบี  เก็บไว้ในตู้เย็น | วัคซีนตับอักเสบบี  Kept In A Refrigerator i.m only | missing |
| 837 | 51201607000002 | Engerix-B (0.5 Ml) Inj | 2 | เก็บไว้ในตู้เย็น วัคซีนตับอักเสบบี  0,1,6 mo | เก็บไว้ในตู้เย็น วัคซีนตับอักเสบบี  0,1,6 mo | missing |
| 838 | 51201607000012 | Heberbiovac HB 10 mcg/0.5 mL INJ Vial | 1 | เก็บไว้ในตู้เย็น วัคซีนตับอักเสบบี  0,1,6 mo | Keep in refrigerator (Hepatitis B vaccine) 0,1,6 mo | missing |
| 839 | 51201615000008 | Prevnar 20 VACCINE PFS 0.5 mL | 1 | Pneumococcal vaccine | Pneumococcal vaccine | missing |
| 840 | 51201616000003 | Imovax-Polio (Ipv)(ยานอกบัญชี) | 1 | ฉีดโดยบุคลากรทางการแพทย์ตามกำหนดวัคซีน | For administration by healthcare professionals per vaccine schedule. | missing |
| 841 | 51201617000003 | Vero Rabies Vaccine (0.5Ml) (Speeda) | 1 | Rabies Vaccine ( เก็บไว้ในตู้เย็น) | Rabies Vaccine ( Kept in a Refrigerator ) | missing |
| 842 | 51201618000001 | Rotarix (Oral Suspension) Vaccine (1.5 Ml) | 1 | ป้องกันไวรัสโรตา | Rotavirus Vaccine | missing |
| 843 | 51201618000002 | Rotateq Vaccine(2Ml) Prefilled Dosing Tube | 1 | ป้องกันไวรัสโรตา | Rotavirus Vaccine | missing |
| 844 | 51201621000002 | Tetanus Toxoid | 1 | ( เก็บไว้ในตู้เย็น) ป้องกันบาดทะยัก 0,1,7 month | ( Kept in a Refrigerator ) ป้องกันบาดทะยัก 0,1,7 month | missing |
| 845 | 51201624000005 | Varivax Vaccine (0.5mL) Vial @ | 1 | เก็บไว้ในตู้เย็น ใช้ทันทีหลังผสม | Kept in a Refrigerator. Use immediately after reconstitute | missing |
| 846 | 51201628000002 | Mmr Vaccine (0.5 Ml) | 1 | MMR เก็บในตู้เย็น | MMr keep in a refrigerator | missing |
| 847 | 51201628700004 | Priorix PRTC 0.5 mL (MMR) | 1 | MMR เก็บในตู้เย็น | MMr keep in a refrigerator | missing |
| 848 | 51201631000001 | Boostrix Pfs Vaccine (0.5 Ml) | 1 | DPT เก็บไว้ในตู้เย็น ห้ามแช่แช็ง | DPT Kept in a Refrigerator (Not freeze) | missing |
| 849 | 51201635000001 | Avaxim 160 U Vaccine (Adult) | 1 | วัคซีนไวรัสตับอักเสบ เอเก็บไว้ในตู้เย็น | วัคซีนไวรัสตับอักเสบ เอKept In A Refrigerator | missing |
| 850 | 51201635000004 | Avaxim 80 U Pediatric | 1 | วัคซีนไวรัสตับอักเสบ เอเก็บไว้ในตู้เย็น | วัคซีนไวรัสตับอักเสบ เอKept In A Refrigerator | missing |
| 851 | 51201647000002 | BCG-TRG (0.1 mL/dose) VACCINE INJ Vial | 2 | เก็บไว้ในตู้เย็น ได้ 2 ชม หลังเปิดใช้ | Kept in a Refrigerator. Use within 2 hr after mixing | missing |
| 852 | 51201649000005 | Gardasil **9** Vaccine (0.5 mL) PFS | 1 | เก็บในตู้เย็น | Keep in refrigerator | missing |
| 853 | 51201649000006 | Gardasil 9 Vaccine (0.5 mL) PFS (Staff) | 1 | เก็บในตู้เย็น | Keep in refrigerator | missing |
| 854 | 51201801000002 | Tetagam P 250 Iu Inj | 1 | ( เก็บไว้ในตู้เย็น) | ( Kept in a Refrigerator ) I.M use only. | missing |
| 855 | 51201802000002 | Neutromax   480 Mcg  Inj(ยานอกบัญชี) | 1 | ยากระตุ้นการสร้างเม็ดเลือด เก็บไว้ในตู้เย็น ห้ามแช่แข็ง | Kept In A Refrigerator Do not freeze or shake. s.c or i.v | missing |
| 856 | 51201803000001 | Neulastim Pps  (6 Mg./0.6 Ml)(ยานอกบัญชี) | 1 | ฉีดใต้ผิวหนังตามแพทย์สั่ง โดยบุคลากรหรือหลังได้รับการสอน | Inject under the skin as prescribed after professional training. | missing |
| 857 | 51201807000020 | Rabies Horse Antiserum (ERIG) 400IU(2mL) | 1 | เก็บยาที่อุณหภูมิ 2-8 C | — | missing |
| 858 | 51210000000026 | Mixer Chemotherapy(ค่าเตรียมยาเคมีบำบัด) | 1 | รายการสำหรับงานภายใน ไม่ใช่ยาสำหรับผู้ป่วยใช้เอง | Internal-use item; not a medicine for patient self-use. | missing |
| 859 | 51211501000002 | Zyloric 100 Mg Tab | 1 | ทานยานี้แล้วให้ดื่มน้ำตามมากๆ)  ยาลดกรดยูริค | ( Drink A Lot Of Water) | missing |
| 860 | 51211501000004 | Zyloric 300 Mg Tab | 1 | ทานยานี้แล้วให้ดื่มน้ำตามมากๆ)  ยาลดกรดยูริค | ( Drink A Lot Of Water ) | missing |
| 861 | 51211503000001 | Probenecid Tablet (500 Mg)  (ยานอกบัญชี) | 1 | (ทานหลังอาหารทันที หรือดื่มน้ำตามมากๆ) | (Take After Meal Immediately Or Drink A Lot Of Water) | missing |
| 862 | 51211606000001 | Anexate (0.5Mg/5Ml)Inj | 1 | 0.5 mg/5ml iv use only;via freely running iv infusion into larger vein | 0.5 mg/5ml iv use only;via freely running iv infusion into larger vein | missing |
| 863 | 51211608000001 | Penicillamine Capsule (250 Mg)(ยานอกบัญชี) | 1 | ท้องว่าง ก่อนอาหาร1ชม.หรือหลังอาหาร2ชม. | Take on an empty stomach, 1 h before or 2 h after food. | missing |
| 864 | 51211613000002 | Sorbitol 20% Solution | 1 | (เขย่าขวดก่อนรับประทานยา) | (Shake Well Before Use) | missing |
| 865 | 51211613000004 | Sorbitol 70% Solution | 1 | (เขย่าขวดก่อนรับประทานยา) | (Shake Well Before Use) | missing |
| 866 | 51211616000009 | Anti Snake Serum Hemato Polyvalent | 1 | IV infusion โดยเริ่มหยดช้าๆ สังเกตอาการแพ้  ถ้าไม่มีอาการผิดปกติจึงเริ่มให้ยาตามคำสั่งแพทย์ | — | missing |
| 867 | 51211618000002 | Ca-R-Bon 260 mg CAPSULE | 1 | (ทานห่างจากยาอื่น 2 ชั่วโมง) | (Take 2 hours after other drug) | missing |
| 868 | 51211618000006 | Activated Charcoal Powder | 1 | ผสมน้ำและใช้ตามคำสั่งบุคลากรทางการแพทย์ | Mix with water and use only as directed by healthcare staff. | missing |
| 869 | 51211618000008 | Activated Charcoal POWDER 5 g | 1 | ผสมน้ำและใช้ตามคำสั่งบุคลากรทางการแพทย์ | Mix with water and use only as directed by healthcare staff. | missing |
| 870 | 51212000000046 | BWC Makam Pom C Plus CAPSULE (30'S) | 1 | ผลิตภัณฑ์อาหารเสริม | Dietary supplement product | missing |
| 871 | 51212004000001 | Reparil 20 Mg Tab | 3 | ลดการบวม-การอักเสบ | Anti-Inflammatory | missing |
| 872 | 51212200000001 | Cytisinicline 1.5 mg TABLET | 1 | ยาเลิกบุหรี่ อาจทำให้การรับรู้รสชาติเปลี่ยน | Smoking cessation pills,May change in appetite | missing |
| 873 | 51212202000010 | Nicomild Chewing Gum (2 Mg) (9's)(ยานอกบัญชี) | 1 | เคี้ยวช้าๆ จนซ่า แล้วพักไว้ข้างกระพุ้งแก้ม ทำซ้ำตามฉลาก | Chew slowly, then park between cheek and gum; repeat as directed. | missing |
| 874 | 51212401000003 | Sildenafil TABLET (100 mg)(ยานอกบัญชี) | 1 | ห้ามใช้ร่วมกับยา nitrate เช่น nitroglycerin/isosorbide เพราะความดันอาจตกอันตราย | Never use with nitrates such as nitroglycerin/isosorbide; BP may fall dangerously. | missing |
| 875 | 51212401000005 | Sildenafil Tablet (50 Mg)(ยานอกบัญชี) | 1 | ห้ามใช้ร่วมกับยา nitrate เช่น nitroglycerin/isosorbide เพราะความดันอาจตกอันตราย | Never use with nitrates such as nitroglycerin/isosorbide; BP may fall dangerously. | missing |
| 876 | 51212404000001 | Cialis Tablet (5 Mg)(ยานอกบัญชี) | 1 | ห้ามใช้ร่วมกับยา nitrate เช่น nitroglycerin/isosorbide เพราะความดันอาจตกอันตราย | Never use with nitrates such as nitroglycerin/isosorbide; BP may fall dangerously. | missing |
| 877 | 51212404000002 | Cialis 20 Mg Tab(ยานอกบัญชี) | 1 | ห้ามใช้ร่วมกับยา nitrate เช่น nitroglycerin/isosorbide เพราะความดันอาจตกอันตราย | Never use with nitrates such as nitroglycerin/isosorbide; BP may fall dangerously. | missing |
| 878 | 51212404000004 | Tadalafil (5 mg) TABLET | 1 | ห้ามใช้ร่วมกับยา nitrate เช่น nitroglycerin/isosorbide เพราะความดันอาจตกอันตราย | Never use with nitrates such as nitroglycerin/isosorbide; BP may fall dangerously. | missing |
| 879 | 51241220000029 | Tretinoin Cream 0.025% (10 G)(ยานอกบัญชี) | 1 | การรักษาสิว, หลีกเลี่ยงแสงแดดขณะใช้ยา | For comedonal acne, Avoid sunlight while using this medication | missing |
| 880 | 51241231000002 | Neotigason 25 Mg Cap(ยานอกบัญชี) | 1 | ห้ามตั้งครรภ์ระหว่างใช้ยาและ 3 ปีหลังหยุดยา; งดแอลกอฮอล์ | Avoid pregnancy for 3 years after stopping; avoid alcohol. | missing |
| 881 | 51241232000002 | Roaccutane 10 Mg Cap(ยานอกบัญชี) | 1 | กินพร้อมอาหาร; ห้ามตั้งครรภ์ระหว่างใช้ยาและ 1 เดือนหลังหยุดยา | Take with food; avoid pregnancy during treatment and for 1 month after. | missing |
| 882 | 51241232000004 | Roaccutane 20 Mg Cap (ยานอกบัญชี) | 1 | กินพร้อมอาหาร; ห้ามตั้งครรภ์ระหว่างใช้ยาและ 1 เดือนหลังหยุดยา | Take with food; avoid pregnancy during treatment and for 1 month after. | missing |
| 883 | 51302308150000 | Clotrimazole 1% POWDER 75 g (ยานอกบัญชี) | 1 | โรยบางๆ บริเวณที่เป็นตามแพทย์สั่ง ใช้ภายนอกเท่านั้น | Apply a thin layer to the affected area; external use only. | missing |
| 884 | 51351606150000 | Dienogest 2 mg TABLET (28'S) | 2 | ช่วยลดระดับฮอร์โมนเอสโตรเจน (ควรรับประทานยาต่อเนื่อง) | Reduce estrogen levels (should take the medicine continuously) | missing |
| 885 | 51362604150000 | Pregabalin 75 mg CAPSULE | 1 | บรรเทาอาการปวดปลายประสาท (อาจทำให้ง่วงนอน) | — | missing |
| 886 | 51990000000000 | TE Dummy Code(Medicine) | 1 | รายการสำหรับงานภายใน ไม่ใช่ยาสำหรับผู้ป่วยใช้เอง | Internal-use item; not a medicine for patient self-use. | missing |
| 887 | 53131501000016 | Propoliz Kid Mouth Spray 10 ML | 1 | ใช้ในช่องปากตามแพทย์สั่ง ล้างมือก่อนและหลังใช้ | Use in the mouth as prescribed; wash hands before and after use. | missing |
| 888 | 53131501000027 | PLU-LIS Kids Mouth Spray 15 mL | 1 | สเปร์ยสำหรับช่องปาก | Oral spray | missing |
| 889 | 53131502000005 | BWC Dr.Dent Toothpaste 70 g | 1 | ยาสีฟันสูตรลดกลิ่นปาก | ยาสีฟันสูตรลดกลิ่นปาก | missing |
| 890 | 53131610000002 | Ocusoft Lid Scrub Plus Foam( 50 Ml) | 1 | ควรถอดคอนแทคเลนส์ก่อนใช้ผลิตภัณฑ์ทุกครั้ง (หากมี) - ใช้เฉพาะภายนอก ระวังอย่าให้เข้าตา | Remove Contact lens before use-External use, Avoid directly contact in the eyes | missing |
| 891 | 53131613000316 | Lipikar Baume Ap plus (200ml)(ยานอกบัญชี) | 1 | ทาผิวภายนอกตามฉลาก หลีกเลี่ยงเข้าตา | Apply to skin as labeled; avoid contact with eyes. | missing |
| 892 | 53131613000814 | Hiruscar Silicone pro (10 g)(ยานอกบัญชี) | 1 | ทาบางๆ บนแผลที่ปิดสนิทแล้วตามฉลาก หลีกเลี่ยงแผลเปิด | Apply to fully closed scars as labeled; avoid open wounds. | missing |
| 893 | 53131613000902 | Eucerin Ultra White Spotless Serum 30mL+Day Fluid 20mL (Set)(ยานอกบัญชี) | 1 | ใช้ภายนอกตามฉลาก และทาครีมกันแดดในตอนกลางวัน | Use externally as labeled; apply sunscreen during the day. | missing |
| 894 | 53131613001143 | ZeHo CREAM MS 40 g(ยานอกบัญชี) | 1 | สำหรับผิวแห้ง ระคายเคืองยาใช้ (ภายนอก ห้ามรับประทาน) | For Dry, irritated skin (EXTERNAL USE ONLY) | missing |
| 895 | 53131613001174 | Oilatum Baby CREAM Emollient 150 mL(ยานอกบัญชี) | 1 | เพิ่มความชุ่มชื้นให้กับผิว | Emollient | missing |
