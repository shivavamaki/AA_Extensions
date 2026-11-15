// Spelling corrections verified against ตารางเภสัช ธค 26.xlsx (December 2026).
// Match both ID and former name so custom staff records are preserved.
const scheduleStaffNameCorrections = {
  "P05": {
    "previous": "สุจีรา",
    "name": "สุชีรา"
  },
  "P07": {
    "previous": "ชนนาถ",
    "name": "ชนินาถ"
  },
  "P10": {
    "previous": "ปุณยพร",
    "name": "ปุณญาพร"
  },
  "P12": {
    "previous": "เมราวี",
    "name": "เมธาวี"
  },
  "P13": {
    "previous": "พิจารณ",
    "name": "พิจาริน"
  },
  "P14": {
    "previous": "ศิราวุธ",
    "name": "ศิวาวุธ"
  },
  "P17": {
    "previous": "ชนนวา",
    "name": "ชนาภา"
  },
  "P18": {
    "previous": "ธัญนิตา",
    "name": "ธัญธิดา"
  },
  "P06": {
    "previous": "อลิสาร์",
    "name": "อคิราภ์"
  },
  "P09": {
    "previous": "เบญศ์",
    "name": "นงนภัส"
  },
  "P11": {
    "previous": "เปรมวนันท์",
    "name": "ปฬาภรณ์"
  },
  "P20": {
    "previous": "ภาณนี",
    "name": "ภาณินี"
  }
};
function correctScheduleStaffName(person) {
  const correction = scheduleStaffNameCorrections[person.id];
  return correction && person.name === correction.previous
    ? { ...person, name: correction.name }
    : person;
}

// Preserve saved IDs and settings, and include the newly confirmed staff member.
function reconcileScheduleStaff(savedStaff, defaults) {
  const result = savedStaff.map(correctScheduleStaffName);
  if (!result.some(person => person.name === "ธัญชนก")) {
    const newcomer = defaults.find(person => person.name === "ธัญชนก");
    if (newcomer) {
      let id = newcomer.id;
      if (result.some(person => person.id === id)) {
        const highest = Math.max(0, ...result.map(person => Number(String(person.id).replace(/^P/, "")) || 0));
        id = `P${String(highest + 1).padStart(2, "0")}`;
      }
      result.push({ ...newcomer, id });
    }
  }
  return result;
}
