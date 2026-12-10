'use strict';

// Product codes come from the local ArcusAir item export and medication report.
// Courses resolve to the same records used by the standalone Vaccine Schedule.
globalThis.BKNDispenseVaccineReferences = (() => {
  const thaiNip = ['สธ. 2569', 'https://ddc.moph.go.th/uploads/publish/1763420260107121721.pdf'];
  const references = new Map();

  function add(selectors, codes, isAge, th, en, source) {
    const courses = selectors.split(' ').flatMap(globalThis.BKNVaccineSchedules.lookup);
    const reference = { isAge, th, en, source, courses };
    for (const code of codes.split(' ')) references.set(code, reference);
  }

  // Thai routine ages. Where relevant the reference identifies the exact formulation.
  add('bcg', '51201647000001 51201647000002', true,
    'แรกเกิด · ก่อนออกจากโรงพยาบาล', 'At birth · before discharge', thaiNip);
  add('hepatitis-b', '51201607000002 51201607000004 51201607000008', true,
    'แรกเกิด · อายุ 1 เดือนเพิ่มเฉพาะทารกที่มารดาเป็นพาหะ HBV',
    'Birth dose · additional 1-month dose for infants of mothers with HBV', thaiNip);
  add('rotavirus:rotarix', '51201618000001', true,
    'Rotarix: อายุ 2 และ 4 เดือน', 'Rotarix: ages 2 and 4 months', thaiNip);
  add('rotavirus:rotateq', '51201618000002', true,
    'RotaTEQ: อายุ 2, 4 และ 6 เดือน', 'RotaTEQ: ages 2, 4 and 6 months', thaiNip);
  add('mmr', '51201628700004 51201628000002 51201628000003', true,
    'MMR: อายุ 9 และ 18 เดือน', 'MMR: ages 9 and 18 months', thaiNip);
  add('imojev', '51201605000005', true,
    'วัคซีนเจอีชนิดเชื้อเป็น: อายุ 1 ปี และ 2 ปี 6 เดือน',
    'Live JE: ages 1 year and 2 years 6 months', thaiNip);
  add('pcv', '51201615000003 51201615000001', true,
    'PCV ตามแผนงานไทย: อายุ 2, 4 และ 12 เดือน · เด็กกลุ่มเสี่ยงใช้ตารางเฉพาะ',
    'Thai routine PCV: ages 2, 4 and 12 months · high-risk children follow a separate schedule',
    ['กรมควบคุมโรค', 'https://www.ddc.moph.go.th/brc/news.php?deptcode=brc&news=61380']);
  add('dt', '51201629000002 51201629000005', true,
    'dT เข็มกระตุ้น · ชั้น ป.6 ตามแผนงานไทย', 'Routine Thai dT booster · Grade 6', thaiNip);
  for (const [selectors, codes] of [
    ['hpv:cervarix-3 hpv:cervarix-2', '51201649000001'],
    ['hpv:gardasil-3 hpv:gardasil-2', '51201649000002'],
    ['gardasil-9', '51201649000005 51201649000006 51201649000007'],
  ]) {
    add(selectors, codes, true, 'โครงการ HPV ไทย · นักเรียนหญิงชั้น ป.5',
      'Thai school HPV program · Grade 5 girls', thaiNip);
  }
  add('tdap', '51201631000001 51201631000003', true,
    'Tdap เข็มกระตุ้นวัยรุ่น · อายุ 11–12 ปี', 'Routine adolescent Tdap booster · ages 11–12 years',
    ['CDC', 'https://www.cdc.gov/tetanus/hcp/vaccine-recommendations/']);
  add('influenza', [
    '51201608000027 51201608000028 51201608000029 51201608000034',
    '51201608000021 51201608000037 51201608000038 51201608000039',
    '51201608000041 51201608000042 51201608000043',
    '51201608000044 51201608000045 51201608000077 51201608000078',
  ].join(' '), true,
    'เริ่มได้ตั้งแต่อายุ 6 เดือน · ให้ตามฤดูกาลและตรวจประวัติเข็มเดิม',
    'Seasonal vaccination from 6 months · check prior doses',
    ['กรมควบคุมโรค', 'https://ddc.moph.go.th/dcd/pagecontent.php?deptcode=dcd&page=1602']);
  add('varivax', '51201624000005', true,
    'Varivax: อายุ 12–15 เดือน และ 4–6 ปี', 'Varivax: ages 12–15 months and 4–6 years',
    ['VARIVAX', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=524cf052-e90e-4595-af0a-608edbe9bd31']);
  add('hepatitis-a', '51201635000004', true,
    'Avaxim 80 U Pediatric: เริ่มได้ที่อายุ 12 เดือน · สำหรับเด็กถึงอายุ 15 ปี',
    'Avaxim 80 U Pediatric: from 12 months through age 15 years',
    ['Sanofi', 'https://www.sanofi.com/assets/countries/india/docs/science-and-innovation/for-healthcare-professionals/product-information/vaccines/avaxim-80-u-pi-mle.pdf']);
  add('hepatitis-a', '51201635000008', true,
    'Vaqta สูตรเด็ก: เริ่มได้ที่อายุ 12 เดือน · เข็มถัดไปห่าง 6–18 เดือน',
    'Pediatric Vaqta: from 12 months · second dose 6–18 months later',
    ['VAQTA', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=89191ae9-7f2b-4206-8397-bf7fce3436ac']);

  // Products with indication-, history-, or formulation-dependent schedules.
  add('rabies-id rabies-im', '51201617000003 51201617000002', false,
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
