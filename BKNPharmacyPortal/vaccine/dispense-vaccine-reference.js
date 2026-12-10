'use strict';

// Product codes come from the local ArcusAir item export and medication report.
// Courses resolve to the same records used by the standalone Vaccine Schedule.
globalThis.BKNDispenseVaccineReferences = (() => {
  const thaiNip = ['สธ. 2569', 'https://ddc.moph.go.th/uploads/publish/1763420260107121721.pdf'];
  const thaiOptional = ['กรมควบคุมโรค 2569', 'https://www.ddc.moph.go.th/uploads/publish/1747420251012225136.pdf#page=8'];
  const references = new Map();

  function add(selectors, codes, isAge, th, en, source, ages) {
    const courses = selectors ? selectors.split(' ').flatMap(globalThis.BKNVaccineSchedules.lookup) : [];
    const reference = { isAge, th, en, source, courses, ages };
    for (const code of codes.split(' ')) references.set(code, reference);
  }

  function addAges(selectors, codes, ages, th, en, source = thaiNip) {
    add(selectors, codes, true, th, en, source, ages);
  }

  const infantSeries = [
    ['เข็ม 1 · อายุ 2 เดือน', 'Dose 1 · 2 months'],
    ['เข็ม 2 · อายุ 4 เดือน', 'Dose 2 · 4 months'],
    ['เข็ม 3 · อายุ 6 เดือน', 'Dose 3 · 6 months'],
  ];
  const booster18Months = ['เข็มกระตุ้น · อายุ 18 เดือน', 'Booster · 18 months'];

  // Infant combination products. An age reference can stand on its own without a Day 0 course.
  addAges(null, '51010070301004 51010070301006', [...infantSeries, booster18Months],
    'Infanrix-IPV/Hib และ Pentaxim เป็นสูตร DTaP-IPV-Hib ตรวจประวัติวัคซีนตับอักเสบบีแยกต่างหาก',
    'Infanrix-IPV/Hib and Pentaxim are DTaP-IPV-Hib. Review hepatitis B vaccination separately.', thaiOptional);
  addAges(null, '51010070301005 51010070301007', [
    ...infantSeries, booster18Months, ['เข็มกระตุ้นวัยก่อนเรียน · อายุ 4–6 ปี', 'Preschool booster · 4–6 years'],
  ],
  'Infanrix-IPV และ Tetraxim เป็นสูตร DTaP-IPV ตรวจประวัติ Hib และตับอักเสบบีแยกต่างหาก',
  'Infanrix-IPV and Tetraxim are DTaP-IPV. Review Hib and hepatitis B vaccination separately.', thaiOptional);
  addAges(null, '51010070301009 51010070301010', infantSeries,
    'Infanrix-Hexa และ Hexaxim เป็นสูตร DTaP-IPV-HB-Hib ตรวจเข็มตับอักเสบบีแรกเกิดและทบทวนสูตรกระตุ้นที่อายุ 18 เดือน',
    'Infanrix-Hexa and Hexaxim are DTaP-IPV-HepB-Hib. Check the hepatitis B birth dose and the formulation for the 18-month booster.',
    thaiOptional);
  addAges(null, '51010070301003', [['ใช้กระตุ้นได้ตั้งแต่อายุ 3 ปีตามฉลากอ้างอิง', 'Booster from age 3 years per reference label']],
    'Boostrix Polio (Tdap-IPV) ใช้กระตุ้น ตรวจว่าได้รับวัคซีนชุดพื้นฐานครบและเข้าเกณฑ์ของโรงพยาบาล',
    'Boostrix Polio (Tdap-IPV) is a booster. Verify completion of the primary series and local eligibility.',
    ['GSK SmPC', 'https://www.medicines.org.uk/emc/product/5302/smpc']);
  addAges(null, '51010070202006', [['อายุ 6 เดือน ถึงก่อนอายุ 6 ปี', 'Ages 6 months to under 6 years']],
    'Entrovac (EV71) ให้ 2 เข็มห่างกัน 1 เดือน ตรวจวันที่ให้เข็มแรกสำหรับการนัดติดตาม',
    'Entrovac (EV71) is given in two doses a month apart. Check the recorded first dose for follow-up.', thaiOptional);
  addAges(null, '51010070301015', [
    ['เข็ม 1 · อายุ 12–15 เดือน', 'Dose 1 · 12–15 months'],
    ['เข็ม 2 · อายุ 4–6 ปี', 'Dose 2 · 4–6 years'],
  ],
  'ProQuad เป็นวัคซีนรวม MMRV ตรวจประวัติวัคซีน MMR และอีสุกอีใสก่อนนัด',
  'ProQuad is MMRV. Review prior MMR and varicella doses before follow-up.',
  ['ProQuad PI', 'https://www.fda.gov/files/vaccines%2C%20blood%20%26%20biologics/published/Package-Insert-Refrigerator-Stable-Formulation-ProQuad.pdf']);
  addAges(null, '51201627000002', [...infantSeries, ['เข็มกระตุ้น · อายุ 15–18 เดือน', 'Booster · 15–18 months']],
    'Hiberix เป็นวัคซีน Hib เดี่ยว ให้นับเข็ม Hib จากวัคซีนรวมด้วยและทบทวนเข็มกระตุ้นตามแผน',
    'Hiberix is a standalone Hib vaccine. Count Hib doses in combination vaccines and check the booster plan.',
    ['Hiberix PI', 'https://www.fda.gov/media/77017/download']);
  addAges(null, '51201616000003', [
    ['IPV เข็ม 1 · อายุ 2 เดือน', 'IPV dose 1 · 2 months'],
    ['IPV เข็ม 2 · อายุ 4 เดือน', 'IPV dose 2 · 4 months'],
  ],
  'Imovax-Polio เป็น IPV ชนิดฉีด ตามแผนงานไทยให้ตรวจประวัติ IPV และ OPV รวมกัน',
  'Imovax-Polio is injectable IPV. Review both IPV and OPV doses against the Thai schedule.');
  addAges(null, '51201616000001', [
    ['อายุ 6 เดือน', '6 months'], ['อายุ 18 เดือน', '18 months'], ['อายุ 4 ปี', '4 years'],
  ],
  'OPV ชนิดรับประทานในแผนงานไทย ตรวจว่าเด็กได้รับ IPV ครบตามเกณฑ์ก่อนให้ OPV',
  'For Thai routine oral OPV, confirm the required IPV doses before the oral series.');

  // Thai routine ages. Where relevant the reference identifies the exact formulation.
  addAges('bcg', '51201647000001 51201647000002',
    [['แรกเกิด', 'At birth']],
    'ตามแผนงานไทย ให้ก่อนออกจากโรงพยาบาล', 'Thai program birth dose before discharge.');
  addAges('hepatitis-b', '51201607000002 51201607000004 51201607000008 51201607000012',
    [['เข็มแรกเกิด', 'Birth dose'], ['อายุ 1 เดือน · เฉพาะตามเกณฑ์', 'Age 1 month · if indicated']],
    'เข็มที่อายุ 1 เดือนสำหรับทารกที่มารดาเป็นพาหะไวรัสตับอักเสบบี',
    'The additional 1-month dose is for infants of mothers with hepatitis B.');
  addAges('rotavirus:rotarix', '51201618000001',
    [['ครั้งที่ 1 · อายุ 2 เดือน', 'Dose 1 · 2 months'], ['ครั้งที่ 2 · อายุ 4 เดือน', 'Dose 2 · 4 months']],
    'Rotarix ให้ 2 ครั้ง ตรวจชนิดวัคซีนเดิมและเกณฑ์อายุก่อนนัดครั้งถัดไป',
    'Rotarix is a 2-dose series. Check the prior product and age limits before the next dose.');
  addAges('rotavirus:rotateq', '51201618000002',
    [['ครั้งที่ 1 · อายุ 2 เดือน', 'Dose 1 · 2 months'], ['ครั้งที่ 2 · อายุ 4 เดือน', 'Dose 2 · 4 months'],
      ['ครั้งที่ 3 · อายุ 6 เดือน', 'Dose 3 · 6 months']],
    'RotaTEQ ให้ 3 ครั้ง ตรวจชนิดวัคซีนเดิมและเกณฑ์อายุก่อนนัดครั้งถัดไป',
    'RotaTEQ is a 3-dose series. Check the prior product and age limits before the next dose.');
  addAges('mmr', '51201628700004 51201628000002 51201628000003',
    [['เข็ม 1 · อายุ 9 เดือน', 'Dose 1 · 9 months'], ['เข็ม 2 · อายุ 18 เดือน', 'Dose 2 · 18 months']],
    'วัคซีนหัด คางทูม และหัดเยอรมัน หากมาช้าให้ตรวจประวัติก่อนใช้ตารางเก็บตก',
    'Measles, mumps and rubella vaccine. Review prior doses for catch-up.');
  addAges('imojev', '51201605000005',
    [['เข็ม 1 · อายุ 1 ปี', 'Dose 1 · 1 year'], ['เข็ม 2 · อายุ 2 ปี 6 เดือน', 'Dose 2 · 2 years 6 months']],
    'อายุอ้างอิงนี้สำหรับวัคซีนเจอีชนิดเชื้อเป็นตามแผนงานไทย ตรวจชนิดและประวัติเข็มเดิม',
    'Thai program ages for live JE vaccine. Confirm the previous formulation and doses.');
  addAges('pcv', '51201615000003 51201615000001',
    [['เข็ม 1 · อายุ 2 เดือน', 'Dose 1 · 2 months'], ['เข็ม 2 · อายุ 4 เดือน', 'Dose 2 · 4 months'],
      ['เข็มกระตุ้น · อายุ 12 เดือน', 'Booster · 12 months']],
    'ช่วงอายุด้านบนสำหรับเด็กทั่วไป เด็กกลุ่มเสี่ยงใช้ตารางอายุ 2, 4, 6 และ 12 เดือน',
    'Routine ages are shown above. The Thai high-risk schedule is at 2, 4, 6 and 12 months.',
    ['กรมควบคุมโรค', 'https://ddc.moph.go.th/odpc11/news.php?deptcode=odpc11&news=61342&news_views=1489']);
  addAges(null, '51201615000006', [
    ...infantSeries, ['เข็มกระตุ้น · อายุ 12–15 เดือน', 'Booster · 12–15 months'],
  ],
  'Vaxneuvance (PCV15): ตัวอย่างชุดทารก 4 เข็มตามฉลาก ทบทวนแผนตามอายุ ความเสี่ยง และ PCV เดิม',
  'Vaxneuvance (PCV15): 4-dose infant label reference. Check age, risk and prior PCV doses.',
  ['Vaxneuvance PI', 'https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=1158fa93-ef41-4a29-8252-9251f94c53c8']);
  addAges(null, '51201615000008', [
    ['เริ่มชุดพื้นฐาน 3 เข็ม · โดยทั่วไปอายุ 2 เดือน', '3-dose primary series · usually starts at 2 months'],
    ['เข็มกระตุ้น · อายุ 11–15 เดือน', 'Booster · 11–15 months'],
  ],
  'Prevnar 20 (PCV20): ช่วงอายุอ้างอิงของทารกตามฉลาก ตรวจประวัติและแผนสำหรับเด็กที่มาช้าหรือผู้ใหญ่',
  'Prevnar 20 (PCV20): infant label reference. Review past doses and use the appropriate catch-up or adult plan.',
  ['อย.', 'https://ndi.fda.moph.go.th/uploads/drug_detail_corporation/doc/word/1302/eddefdfee2940024d421aa8539cb455f-a1.pdf']);
  addAges('dt', '51201629000001 51201629000002 51201629000005',
    [['ชั้นประถมศึกษาปีที่ 6', 'Grade 6']],
    'เข็มกระตุ้น dT ตามแผนงานไทย ตรวจประวัติเข็มเดิมหากมารับวัคซีนไม่ครบ',
    'Thai school dT booster. Review the vaccination record for catch-up.');
  for (const [selectors, codes] of [
    ['hpv:cervarix-3 hpv:cervarix-2', '51201649000001'],
    ['hpv:gardasil-3 hpv:gardasil-2', '51201649000002'],
    ['gardasil-9', '51201649000005 51201649000006 51201649000007'],
  ]) {
    addAges(selectors, codes, [['นักเรียนหญิงชั้นประถมศึกษาปีที่ 5', 'Grade 5 girls']],
      'กลุ่มเป้าหมายโครงการ HPV ไทย ตรวจชนิดวัคซีน เกณฑ์โครงการ และประวัติเข็มเดิม',
      'Thai school HPV program. Check formulation, program criteria and previous doses.');
  }
  addAges('tdap', '51010070110001 51201631000001 51201631000003', [['อายุ 11–12 ปี', 'Ages 11–12 years']],
    'ช่วงอายุอ้างอิงสำหรับเข็มกระตุ้น Tdap ในวัยรุ่น', 'Reference age for the adolescent Tdap booster.',
    ['CDC', 'https://www.cdc.gov/tetanus/hcp/vaccine-recommendations/']);
  addAges('influenza', [
    '51201608000027 51201608000028 51201608000029 51201608000034',
    '51201608000021 51201608000037 51201608000038 51201608000039',
    '51201608000041 51201608000042 51201608000043',
    '51201608000044 51201608000045 51201608000077 51201608000078',
    '51051019010004 51051019010006 51201608000071 51201608150001',
  ].join(' '), [['เริ่มได้ตั้งแต่อายุ 6 เดือน', 'From age 6 months']],
    'วัคซีนตามฤดูกาล ตรวจประวัติเดิมเพื่อดูว่าเด็กเข้าเกณฑ์รับ 2 เข็มหรือไม่',
    'Seasonal vaccination. Check prior doses to see whether a child needs two doses.',
    ['กรมควบคุมโรค', 'https://ddc.moph.go.th/dcd/pagecontent.php?deptcode=dcd&page=1602']);
  addAges(null, '51201608150000', [['อายุ 2–49 ปี', 'Ages 2–49 years']],
    'FluMist เป็นวัคซีนไข้หวัดใหญ่ชนิดเชื้อเป็นพ่นจมูก เด็กอายุ 2–8 ปีให้ตรวจประวัติเข็มเดิมและข้อห้ามตามฉลาก',
    'FluMist is a live nasal influenza vaccine. For ages 2–8, check prior doses and label contraindications.',
    ['อย.', 'https://ndi.fda.moph.go.th/uploads/drug_detail_corporation/doc/word/1259/330fc8e2e1ee10adb38ce0d4a9fdaba1-a1.pdf']);
  addAges('varivax', '51201624000005',
    [['เข็ม 1 · อายุ 12–15 เดือน', 'Dose 1 · 12–15 months'], ['เข็ม 2 · อายุ 4–6 ปี', 'Dose 2 · 4–6 years']],
    'วัคซีนอีสุกอีใส Varivax หากมาช้าให้ตรวจอายุและระยะห่างจากเข็มเดิม',
    'Varivax chickenpox vaccine. For catch-up, check age and the interval from the previous dose.',
    ['VARIVAX', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=524cf052-e90e-4595-af0a-608edbe9bd31']);
  addAges('hepatitis-a', '51201635000004', [['อายุ 12 เดือน ถึง 15 ปี', 'Ages 12 months through 15 years']],
    'Avaxim 80 U สูตรเด็ก ตรวจวันที่ให้เข็มแรกและช่วงห่างตามฉลากก่อนนัดเข็มถัดไป',
    'Avaxim 80 U pediatric formulation. Use the recorded first dose and the product interval for follow-up.',
    ['Sanofi', 'https://www.sanofi.com/assets/countries/india/docs/science-and-innovation/for-healthcare-professionals/product-information/vaccines/avaxim-80-u-pi-mle.pdf']);
  addAges('hepatitis-a', '51201635000008', [['เริ่มได้ตั้งแต่อายุ 12 เดือน', 'From age 12 months']],
    'Vaqta สูตรเด็ก: เข็มที่ 2 ห่างจากเข็มแรก 6–18 เดือน ตรวจสูตรและวันที่ให้เข็มแรก',
    'Pediatric Vaqta: dose 2 is 6–18 months after the first. Confirm the formulation and first-dose date.',
    ['VAQTA', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=89191ae9-7f2b-4206-8397-bf7fce3436ac']);
  addAges('hepatitis-a', '51201635000010', [['อายุ 12 เดือน ถึง 18 ปี', 'Ages 12 months through 18 years']],
    'Havrix 720 สูตรเด็ก ตรวจวันที่ให้เข็มแรกและช่วงห่างตามฉลากก่อนนัดเข็มถัดไป',
    'Havrix 720 pediatric formulation. Check the recorded first-dose date and label interval.',
    ['Havrix PI', 'https://www.fda.gov/vaccines-blood-biologics/vaccines/havrix']);
  addAges(null, '51201635000009', [['ตั้งแต่อายุ 18 เดือนตามฉลากอ้างอิง', 'From age 18 months per reference label']],
    'Mevac-A เป็นวัคซีนตับอักเสบเอชนิดเชื้อเป็นแบบเข็มเดียว ตรวจชนิดวัคซีนเดิมและข้อห้ามของวัคซีนเชื้อเป็น',
    'Mevac-A is a single-dose live hepatitis A vaccine. Check prior formulation and live-vaccine contraindications.',
    ['เอกสารผลิตภัณฑ์', 'https://www.biogenetech.co.th/th/products/mevac-a-th/']);
  addAges(null, '51201624000011', [['อายุ 12 เดือน ถึง 12 ปี ตามฉลาก', 'Ages 12 months through 12 years per label']],
    'SKYVaricella เป็นวัคซีนอีสุกอีใสชนิดเชื้อเป็น ตรวจชนิดวัคซีนและประวัติก่อนนัดเข็มถัดไป',
    'SKYVaricella is live varicella vaccine. Check the formulation and prior doses when planning follow-up.',
    ['WHO package insert', 'https://extranet.who.int/prequal/sites/default/files/vwa_vaccine/pq_347_Varicella_1dose_SK_PI-2019.pdf']);

  // Products with indication-, history-, or formulation-dependent schedules.
  add('rabies-id rabies-im', '51201617000001 51201617000002 51201617000003', false,
    'ตารางพิษสุนัขบ้าขึ้นกับการสัมผัสโรค วิธีให้ และประวัติวัคซีนเดิม',
    'Rabies schedules depend on exposure, route and prior vaccination',
    ['สถาบันวัคซีนแห่งชาติ', 'https://vims.nvi.go.th/VIMSFile/Factsheet/2568-02-rabies-vaccine.pdf']);
  add('qdenga', '51201608000064', false,
    'QDENGA · ตามฉลากไทย อายุ 4–60 ปี · 2 เข็ม เดือน 0 และ 3',
    'QDENGA · Thai label ages 4–60 years · 2 doses at months 0 and 3',
    ['อย.', 'https://ndi.fda.moph.go.th/drug_detail/index/?rcno=6600004&rctype=2C&register=MkMgNC82NihOQkMp']);
  add('dengvaxia', '51201608000032', false,
    'Dengvaxia · ตรวจหลักฐานการติดเชื้อเดงกีเดิมและข้อบ่งใช้ตามฉลาก',
    'Dengvaxia · verify prior dengue infection and local product eligibility',
    ['EMA', 'https://www.ema.europa.eu/en/medicines/human/EPAR/dengvaxia']);
  add('twinrix', '51010070203001', false,
    'Twinrix รวมวัคซีนตับอักเสบเอและบี · ตรวจสูตรและประวัติวัคซีนทั้งสองชนิด',
    'Twinrix combines hepatitis A and B · check the formulation and prior doses of both');
  add('hepatitis-a', '51201635000001', false,
    'Avaxim 160 U สูตรผู้ใหญ่ · ตรวจประวัติเข็มแรกและช่วงห่างตามฉลาก',
    'Avaxim 160 U adult formulation · confirm the first dose and label interval');
  add('hepatitis-a', '51201635000007', false,
    'Havrix 1440 สูตรผู้ใหญ่ ตรวจประวัติเข็มแรกและช่วงห่างตามฉลาก',
    'Havrix 1440 adult formulation. Verify the first dose and label interval.',
    ['Havrix PI', 'https://www.fda.gov/vaccines-blood-biologics/vaccines/havrix']);
  add('influenza:single', '51201608000060', false,
    'Efluelda เป็นวัคซีนไข้หวัดใหญ่ขนาดสูงสำหรับผู้สูงอายุที่เข้าเกณฑ์ ตรวจข้อบ่งใช้ตามฉลาก',
    'Efluelda is a high-dose seasonal influenza vaccine for eligible older adults. Confirm the local label.',
    thaiOptional);
  add('pneumovax-23', '51201615000004 51201615000005', false,
    'Pneumovax 23 เป็น PPSV23 ตรวจกลุ่มเสี่ยงและประวัติ PCV/PPSV23 ก่อนกำหนดช่วงห่าง',
    'Pneumovax 23 is PPSV23. Check risk and prior PCV/PPSV23 doses before setting timing.',
    ['Pneumovax 23 PI', 'https://www.dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=bb362a20-6d91-4ae8-bebb-9ee8b2591814&type=display']);
  add('skyzoster', '51201624000010', false,
    'SKYZoster เป็นวัคซีนงูสวัดชนิดเชื้อเป็น ตรวจภูมิคุ้มกัน ข้อห้าม และคุณสมบัติตามแนวทางไทย',
    'SKYZoster is a live zoster vaccine. Check immune status, contraindications and Thai eligibility.',
    ['SK bioscience', 'https://www.skbioscience.com/en/business/products_01_01?id=2']);
  add('hepatitis-b:primary', '51201607000001 51201607000003 51201607000009', false,
    'ตับอักเสบบี · ตรวจความแรงและประวัติเข็มเดิมก่อนนัดเข็มถัดไป',
    'Hepatitis B · verify product strength and prior doses before scheduling the next dose');
  for (const [selector, code] of [
    ['menactra', '51201610000001'],
    ['menquadfi', '51201610000004'],
    ['bexsero', '51201610000005'],
  ]) {
    add(selector, code, false,
      'ตารางวัคซีนไข้กาฬหลังแอ่นขึ้นกับชนิดวัคซีน อายุ และปัจจัยเสี่ยง',
      'Meningococcal schedules depend on vaccine type, age and risk',
      ['CDC', 'https://www.cdc.gov/meningococcal/hcp/vaccine-recommendations/']);
  }
  add('tt', '51201621000002', false,
    'กรณีมีบาดแผล ให้ตรวจชนิดแผลและประวัติวัคซีนบาดทะยัก',
    'For wound prophylaxis, check the wound type and prior tetanus doses',
    ['CDC', 'https://www.cdc.gov/tetanus/hcp/clinical-guidance/']);
  add('typhim', '51201623000001', false,
    'ไทฟอยด์ · ตรวจความเสี่ยงจากการเดินทางหรือการสัมผัสและประวัติวัคซีน',
    'Typhoid · check travel or exposure risk and vaccination history',
    ['CDC', 'https://www.cdc.gov/typhoid-fever/hcp/clinical-overview/index.html']);
  add('arexvy', '51010070202007', false,
    'Arexvy · วัคซีน RSV สำหรับผู้ใหญ่ตามข้อบ่งใช้ ตรวจปัจจัยเสี่ยงและประวัติการฉีด',
    'Arexvy · adult RSV vaccine. Check eligibility, risk factors and prior RSV vaccination');
  add('abrysvo', '51010070202008', false,
    'Abrysvo · ตรวจข้อบ่งใช้สำหรับผู้ใหญ่หรือการให้วัคซีนระหว่างตั้งครรภ์',
    'Abrysvo · confirm the adult or maternal indication',
    ['FDA', 'https://www.fda.gov/vaccines-blood-biologics/abrysvo']);
  add('shingrix', '51201624000012', false,
    'Shingrix · ช่วงห่างเข็มขึ้นกับภาวะภูมิคุ้มกันและแผนการฉีด',
    'Shingrix · dose timing depends on immune status and the ordered regimen',
    ['FDA', 'https://www.fda.gov/vaccines-blood-biologics/vaccines/shingrix']);

  return references;
})();
