(() => {
  const byId = id => document.getElementById(id);
  const scene = byId('workstation-scene');
  const pins = byId('workstation-pins');
  const characterLayer = byId('workstation-characters');
  const artwork = byId('workstation-art');
  const feed = byId('workstation-feed');
  const counts = byId('workstation-counts');
  const details = byId('workstation-details');
  const directory = byId('workstation-directory');
  const search = byId('workstation-search');
  const list = byId('workstation-list');
  const desks = {
    // Label and monitor bounds in source-image pixels.
    server: { label: [550, 218, 104, 34] },
    dispenser: { label: [100, 495, 131, 36], screen: [135, 540, 65, 43] },
    tech2: { label: [674, 344, 145, 36], screen: [714, 390, 52, 46] },
    hm2: { label: [822, 452, 89, 36], screen: [841, 493, 52, 49] },
    hm1: { label: [548, 496, 97, 36], screen: [579, 540, 50, 43] },
    'ipd-pharmacist': { label: [323, 533, 156, 35], screen: [378, 575, 48, 52] },
    iv: { label: [514, 649, 78, 37], screen: [534, 698, 61, 49] },
    tech1: { label: [699, 637, 141, 36], screen: [733, 683, 50, 48] },
    'floor2-pharmacist1': { label: [1141, 253, 137, 35], screen: [1183, 296, 56, 41] },
    'floor2-tech': { label: [1297, 255, 126, 34], screen: [1338, 296, 52, 44] },
    'floor2-pharmacist2': { label: [1453, 253, 137, 35], screen: [1500, 299, 50, 40] },
    opd1: { name: 'Incharge', label: [1153, 664, 153, 37], screen: [1197, 709, 55, 42] },
    opd2: { name: 'Clinical', label: [1368, 664, 156, 37], screen: [1408, 711, 55, 39] },
  };
  const characters = {
    // Sprite bounds in source-image pixels. Sizes account for transparent padding,
    // and the cropped cat and shared poses use their own proportions.
    ipd: [
      ['Airry', 'airry', [177, 600, 88, 88]],
      ['Parn', 'parn', [230, 569, 91, 91], 'Gossiping with Airry', 'Psst…'],
      ['Nin & Teaw', 'nin-teaw', [617, 382, 100, 100], 'Two pharmacy technicians sorting cartons and checking labels'],
      ["P'A", 'p-a', [699, 436, 104, 104], 'Man in a suit looking around the pharmacy'],
      ['Madeaw', 'madeaw', [468, 350, 93, 93], 'Pharmacist with an RX-78-2 Gundam cosplay animation'],
      ['Neuy, Yok & Tip', 'neuy-yok-geegee', [324, 405, 110, 110], 'Three girls in school sports-day uniforms forming a human pyramid'],
      ['Khaimod', 'khaimod', [404, 376, 88, 88], 'Coach in a tennis uniform and headband'],
      ['Maprang', 'maprang', [552, 251, 108, 43], 'Orange tabby asleep on the server'],
      ['Darin', 'darin', [655, 259, 67, 67], 'Colorful bird sleeping on the partition'],
      ['Akira', 'akira', [509, 554, 88, 88]],
      ['Som', 'som', [288, 618, 94, 94]],
      ['Phattranit', 'aom', [453, 738, 91, 91]],
      ['Cat', 'cat', [771, 536, 88, 88]],
      ['Bo & Tip', 'bo-tip', [861, 552, 98, 98], 'Two pharmacy technicians whispering to each other'],
      ['Praew', 'praw', [649, 731, 91, 91], 'Zombie pharmacy technician'],
      ['Bat', 'bat', [747, 772, 89, 89], 'Scowling zombie making a dismissive gesture'],
      ['Nuey', 'nuey', [662, 824, 89, 89], 'Zombie eating meatballs from a skewer'],
      ['Bell', 'bel', [572, 795, 88, 88], 'Sleepy zombie with closed eyes'],
      ['Namtan', 'namtan', [488, 835, 81, 81], 'Sister sitting in meditation and praying for the zombies'],
    ],
    opd: [
      ['Fon', 'fon', [1287, 658, 99, 91], 'Pharmacist checking medicine on the shelf behind the counter'],
      ['Lin', 'lin', [1524, 659, 92, 92], 'Fashionable pharmacist in front of the refrigerator behind the counter'],
      ['Chin_Chin', 'chin-chin', [1299, 751, 94, 94]],
      ['Oum', 'oum', [1123, 761, 89, 89]],
      ['Aliss', 'aliss', [1211, 746, 96, 96], 'Pharmacy technician listening to Oum'],
      ['Aom', 'opd-aom', [1381, 752, 92, 92], 'Junior pharmacist carrying a medication tray'],
      ['Pam', 'pam', [1465, 762, 88, 88]],
    ],
    floor2: [
      ['Bee', 'bee', [1125, 332, 95, 95]],
      ['John', 'john', [1441, 340, 88, 88]],
      ['pop', 'pop', [1275, 337, 91, 91]],
    ],
  };
  const statuses = {
    working: 'Working',
    idle: 'Idle',
    unseen: 'No activity recorded',
    stale: 'Activity unavailable',
  };
  const mapButtons = new Map();
  const rows = new Map();
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23',
  });
  let stations = new Map();
  let selected = null;
  let stale = false;

  function localTime(seconds) {
    return timeFormat.format(seconds * 1000);
  }

  function place(element, [x, y, width, height]) {
    element.style.left = `${x / 1672 * 100}%`;
    element.style.top = `${y / 941 * 100}%`;
    element.style.width = `${width / 1672 * 100}%`;
    element.style.height = `${height / 941 * 100}%`;
  }

  function renderCharacters() {
    for (const [room, crew] of Object.entries(characters)) {
      for (const [name, sprite, bounds, description = '', speech] of crew) {
        const character = document.createElement('figure');
        character.className = `workstation-character workstation-character-${room}`;
        character.dataset.character = sprite;
        place(character, bounds);

        const spritePath = `/static/workstation-characters/${sprite}`;
        const spriteFrame = document.createElement('picture');
        spriteFrame.className = 'workstation-character-frame';
        const animation = document.createElement('source');
        animation.media = '(prefers-reduced-motion: no-preference)';
        animation.srcset = `${spritePath}.gif`;
        const image = document.createElement('img');
        image.src = `${spritePath}.png`;
        image.alt = description;
        image.decoding = 'async';
        spriteFrame.append(animation, image);

        const caption = document.createElement('figcaption');
        caption.textContent = name;
        if (speech) {
          const bubble = document.createElement('span');
          bubble.className = 'workstation-character-speech';
          bubble.textContent = speech;
          character.append(bubble);
        }
        character.append(spriteFrame, caption);
        characterLayer.append(character);
      }
    }
  }

  function select(ip) {
    selected = ip;
    renderDetails();
    updateStations();
  }

  function statusFor(station) {
    return stale ? 'stale' : station.status;
  }

  function renderDetails() {
    const station = stations.get(selected);
    details.hidden = !station;
    if (!station) return;
    const lastSeen = station.lastSeen ? `Last request ${localTime(station.lastSeen)} ICT` : 'No requests since server startup';
    const text = `${station.label} · ${station.ip} · ${station.area} · ${statuses[statusFor(station)]} · ${lastSeen} · ${station.requestCount} requests since startup`;
    if (details.textContent !== text) details.textContent = text;
  }

  function buttonFor(station, className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.addEventListener('click', () => select(station.ip));
    return button;
  }

  function updateStations() {
    const term = search.value.trim().toLowerCase();
    for (const [ip, row] of rows) {
      if (stations.has(ip)) continue;
      row.remove();
      rows.delete(ip);
    }
    for (const station of stations.values()) {
      const { ip, area, label, desk } = station;
      const status = statusFor(station);
      const displayName = label === ip ? ip : `${label} (${ip})`;
      if (Object.hasOwn(desks, desk)) {
        let pin = mapButtons.get(ip);
        if (!pin) {
          const position = desks[desk];
          const button = buttonFor(station, 'workstation-pin');
          place(button, position.label);
          let screen;
          if (position.screen) {
            screen = document.createElement('span');
            screen.className = 'workstation-screen';
            place(screen, position.screen);
            pins.append(screen);
          }
          pins.append(button);
          pin = { button, screen };
          mapButtons.set(ip, pin);
        }
        pin.button.textContent = label;
        pin.button.dataset.status = status;
        pin.button.title = `${displayName} · ${statuses[status]}`;
        pin.button.setAttribute('aria-label', `${displayName}, ${area}, ${statuses[status]}`);
        pin.button.setAttribute('aria-pressed', String(ip === selected));
        if (pin.screen) pin.screen.dataset.status = status;
      }
      let row = rows.get(ip);
      if (!row) {
        row = buttonFor(station, 'workstation-row');
        list.append(row);
        rows.set(ip, row);
      }
      row.textContent = `${area} · ${displayName} · ${statuses[status]}`;
      row.dataset.status = status;
      row.setAttribute('aria-pressed', String(ip === selected));
      row.hidden = !`${area} ${displayName}`.toLowerCase().includes(term);
    }
  }

  async function poll() {
    try {
      const response = await fetch('/api/workstation-activity', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 403) {
        feed.textContent = 'Workstation activity is available on the pharmacy network.';
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      stations = new Map(data.stations.map(station => [station.ip, {
        ...station,
        label: desks[station.desk]?.name ?? station.label,
      }]));
      stale = false;
      if (!artwork.getAttribute('src')) {
        artwork.src = '/dashboard/pharmacy-floor.png';
        renderCharacters();
      }
      scene.hidden = false;
      directory.hidden = false;
      counts.hidden = false;
      const working = data.stations.filter(station => station.status === 'working').length;
      const idle = data.stations.filter(station => station.status === 'idle').length;
      const unseen = data.stations.length - working - idle;
      counts.textContent = `${working} working · ${idle} idle · ${unseen} with no activity recorded`;
      if (feed.dataset.updatedAt !== String(data.updatedAt)) {
        feed.dataset.updatedAt = data.updatedAt;
        feed.textContent = `Updated ${localTime(data.updatedAt)} Bangkok time`;
      }
      updateStations();
      renderDetails();
    } catch {
      stale = true;
      counts.hidden = true;
      feed.textContent = feed.dataset.updatedAt
        ? `Activity unavailable. Last update ${localTime(Number(feed.dataset.updatedAt))} Bangkok time.`
        : 'Activity unavailable. Waiting for the pharmacy server.';
      updateStations();
      renderDetails();
    }
    window.setTimeout(poll, 4000);
  }

  search.addEventListener('input', updateStations);
  poll();
})();
