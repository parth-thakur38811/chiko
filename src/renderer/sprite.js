// Chiko's sprite: an inline SVG drawn to match the owner's reference picture.
// Classic script (no modules) so it works in the pet window and the gallery.
//
// viewBox 0 0 120 100, feet at y = 100. The art faces LEFT (3/4 view from the
// front-left); the stage mirrors it when facing right. Effects that must not be
// mirrored (bubble, bulb, heart, Z's) live in a second, unmirrored SVG (.fx).
// Every shape that should catch the mouse has the class "hit".
(function () {
  const defs = `
    <defs>
      <linearGradient id="chiko-front" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#B3DEFE"/>
        <stop offset="0.55" stop-color="#9DD0FB"/>
        <stop offset="1" stop-color="#8CC4F6"/>
      </linearGradient>
      <linearGradient id="chiko-side" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5399EA"/>
        <stop offset="1" stop-color="#3F82D9"/>
      </linearGradient>
      <linearGradient id="chiko-screen" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#14245A"/>
        <stop offset="1" stop-color="#0B1638"/>
      </linearGradient>
      <linearGradient id="chiko-plate" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#A9D6FC"/>
        <stop offset="1" stop-color="#8DC4F6"/>
      </linearGradient>
      <filter id="chiko-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="blur"/>
        <feFlood flood-color="#57E6FF" flood-opacity="0.95"/>
        <feComposite in2="blur" operator="in" result="glow"/>
        <feMerge><feMergeNode in="glow"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="chiko-soft" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.6"/>
      </filter>
    </defs>`;

  const leg = (cls, x0, split, x1, light, dark, bottom = 100) => `
      <g class="leg ${cls} hit">
        <rect x="${x0}" y="74" width="${x1 - x0}" height="${bottom - 74}" rx="2.4" fill="${dark}"/>
        <rect x="${x0}" y="74" width="${split - x0}" height="${bottom - 74}" rx="2.4" fill="${light}"/>
        <rect x="${split - 1.2}" y="74" width="1.2" height="${bottom - 74 - 1.5}" fill="${light}"/>
      </g>`;

  const pet = `
  <svg class="pet" viewBox="0 0 120 100" aria-hidden="true">
    ${defs}
    <ellipse class="shadow" cx="55" cy="100.5" rx="50" ry="2.2" fill="#0E1A40" opacity="0.12"/>
    <g class="rig">
      <g class="legs">
        ${leg('leg-br', 87, 87, 101.5, '#3A74D6', '#3A74D6', 99.3)}
        ${leg('leg-bl', 65, 76, 83.4, '#74B6F4', '#2058C4')}
        ${leg('leg-fr', 34.4, 44, 53.6, '#74B6F4', '#2058C4')}
        ${leg('leg-fl', 13, 21.6, 31, '#74B6F4', '#2058C4')}
      </g>
      <g class="torso">
        <path class="side hit" fill="url(#chiko-side)"
          d="M74,8 L96,11.2 Q102,12 102.3,18 L104.6,70 Q104.9,76.2 99,76.8 L78,79.8 Z"/>
        <g class="port hit">
          <rect x="90.5" y="28.5" width="11.5" height="31.5" rx="3" fill="#A6D3FA"/>
          <rect x="99.5" y="28" width="18.5" height="32.5" rx="3.4" fill="url(#chiko-plate)"/>
          <rect x="99.5" y="28" width="2.2" height="32.5" rx="1.1" fill="#C3E3FD" opacity="0.8"/>
          <rect x="104.6" y="36" width="9.8" height="16.4" rx="2.2" fill="#1B4FB4"/>
        </g>
        <g class="arm">
          <rect x="109.5" y="40.4" width="20" height="7.6" rx="3.8" fill="#4F8FE3"/>
          <rect x="109.5" y="40.4" width="20" height="2.6" rx="1.3" fill="#6BA6EE"/>
          <circle cx="131" cy="44.2" r="5.8" fill="#A6D3FA"/>
          <circle cx="129.4" cy="42.5" r="1.8" fill="#CBE7FE"/>
        </g>
        <g class="camera">
          <rect x="121" y="11.6" width="7" height="4.4" rx="1.4" fill="#DCE5F1"/>
          <rect x="119" y="14.6" width="25" height="18" rx="4.2" fill="#F4F7FC"/>
          <rect x="119" y="27.4" width="25" height="5.2" rx="2.6" fill="#D3DDEC"/>
          <rect x="137.6" y="17" width="4.2" height="3" rx="0.8" fill="#FFD95A"/>
          <circle cx="131.5" cy="23.6" r="6.6" fill="#2A3550"/>
          <circle cx="131.5" cy="23.6" r="4.4" fill="#0E1A40"/>
          <circle cx="129.8" cy="21.9" r="1.5" fill="#9FE9FF"/>
          <g class="burst">
            <circle cx="131.5" cy="23.6" r="12" fill="#FFFFFF" filter="url(#chiko-soft)"/>
            <path fill="#FFFFFF" stroke="#FFE9A8" stroke-width="0.6" d="M131.5,3 L134.3,20.8 L152,23.6 L134.3,26.4 L131.5,44 L128.7,26.4 L111,23.6 L128.7,20.8 Z"/>
          </g>
        </g>
        <path class="front hit" fill="url(#chiko-front)"
          d="M2,21 Q2,14 9,13.4 L72,8.6 Q79,8 79.1,15 L80.3,73 Q80.4,80 73.4,80.1 L8.4,80.4 Q1.4,80.4 1.4,73.4 Z"/>
        <path class="front-shine" fill="#FFFFFF" opacity="0.22"
          d="M6,20 Q6,17 9.5,16.6 L40,14.3 Q42,14.2 41,15.6 Q30,18 8.5,24 Q6,24.6 6,22.5 Z"/>
        <path class="screen hit" fill="url(#chiko-screen)"
          d="M8,33.4 Q8,28.4 13,28.1 L65.4,24.9 Q70.4,24.6 70.5,29.6 L71.5,60 Q71.6,65 66.6,65.2 L13.4,66.8 Q8.4,67 8.4,62 Z"/>
        <g class="eyes" filter="url(#chiko-glow)">
          <g class="eyes-blink">
            <g class="eyes-happy" fill="none" stroke="#E8FEFF" stroke-width="3.1" stroke-linecap="round">
              <path d="M14,53.5 C14,38 31,38 31,53.5"/>
              <path d="M47,52.3 C47,37 64,37 64,52.3"/>
            </g>
            <g class="eyes-neutral" fill="#E8FEFF">
              <rect x="19.5" y="41.5" width="6.4" height="12" rx="3.2"/>
              <rect x="52.4" y="40.2" width="6.4" height="12" rx="3.2"/>
            </g>
            <g class="eyes-up" fill="#E8FEFF">
              <rect x="21" y="36.5" width="6.4" height="11" rx="3.2"/>
              <rect x="53.9" y="35.2" width="6.4" height="11" rx="3.2"/>
            </g>
            <g class="eyes-dots" fill="#E8FEFF">
              <circle cx="29" cy="47.5" r="3"/>
              <circle cx="39.5" cy="47" r="3"/>
              <circle cx="50" cy="46.5" r="3"/>
            </g>
            <g class="eyes-wide" fill="none" stroke="#E8FEFF" stroke-width="2.6">
              <circle cx="22.6" cy="47.5" r="6"/>
              <circle cx="55.6" cy="46.2" r="6"/>
            </g>
            <g class="eyes-dizzy" fill="none" stroke="#E8FEFF" stroke-width="1.9" stroke-linecap="round">
              <path class="spiral" d="M22.6,47.5 m-1.8,0 a1.8,1.8 0 1 1 3.6,0 a3.6,3.6 0 1 1 -7.2,0 a5.4,5.4 0 1 1 10.8,0"/>
              <path class="spiral" d="M55.6,46.2 m-1.8,0 a1.8,1.8 0 1 1 3.6,0 a3.6,3.6 0 1 1 -7.2,0 a5.4,5.4 0 1 1 10.8,0"/>
            </g>
            <g class="eyes-wink" fill="none" stroke="#E8FEFF" stroke-width="3.1" stroke-linecap="round">
              <path d="M14,53.5 C14,38 31,38 31,53.5"/>
              <path d="M49,47 L56,43.5 M49,47 L56,50.5"/>
            </g>
            <g class="eyes-sleep" fill="none" stroke="#E8FEFF" stroke-width="2.6" stroke-linecap="round">
              <path d="M15.5,48 Q22.6,53.5 30,48"/>
              <path d="M48.5,46.8 Q55.6,52.3 63,46.8"/>
            </g>
            <g class="eyes-hearts" fill="#FF8DBD">
              <path d="M22.6,54 C14,48 15.5,40.5 19.6,40.5 C21.4,40.5 22.3,41.8 22.6,42.8 C22.9,41.8 23.8,40.5 25.6,40.5 C29.7,40.5 31.2,48 22.6,54 Z"/>
              <path d="M55.6,52.7 C47,46.7 48.5,39.2 52.6,39.2 C54.4,39.2 55.3,40.5 55.6,41.5 C55.9,40.5 56.8,39.2 58.6,39.2 C62.7,39.2 64.2,46.7 55.6,52.7 Z"/>
            </g>
          </g>
        </g>
      </g>
    </g>
  </svg>`;

  const fx = `
  <svg class="fx" viewBox="0 0 120 100" aria-hidden="true">
    <g class="bubble">
      <circle cx="52" cy="3" r="2" fill="#FFFFFF" stroke="#BFDDF8" stroke-width="0.8"/>
      <circle cx="47" cy="-4" r="3.2" fill="#FFFFFF" stroke="#BFDDF8" stroke-width="0.8"/>
      <path fill="#FFFFFF" stroke="#BFDDF8" stroke-width="0.9"
        d="M20,-14 C14,-14 13,-22 19,-24 C18,-31 27,-34 31,-29 C34,-36 46,-35 47,-28 C53,-30 58,-23 54,-19 C58,-15 53,-9 48,-11 C45,-6 36,-6 33,-10 C29,-6 21,-8 20,-14 Z"/>
      <g class="bubble-dots" fill="#4A90E2">
        <circle cx="26" cy="-19" r="2.6"/>
        <circle cx="35" cy="-19" r="2.6"/>
        <circle cx="44" cy="-19" r="2.6"/>
      </g>
    </g>
    <g class="bulb">
      <g stroke="#FFD95A" stroke-width="1.6" stroke-linecap="round">
        <path d="M40,-37 L40,-41"/><path d="M29,-32 L26,-35"/><path d="M51,-32 L54,-35"/>
        <path d="M26,-22 L22,-22"/><path d="M54,-22 L58,-22"/>
      </g>
      <circle cx="40" cy="-23" r="8" fill="#FFD95A"/>
      <circle cx="37.5" cy="-25.5" r="2.4" fill="#FFF3C4"/>
      <rect x="36.3" y="-16" width="7.4" height="5" rx="1.4" fill="#B8C2D0"/>
    </g>
    <g class="heart">
      <path fill="#FF6FA5" d="M40,-2 C28,-10 30,-21 36,-21 C38.5,-21 39.6,-19.2 40,-17.8 C40.4,-19.2 41.5,-21 44,-21 C50,-21 52,-10 40,-2 Z"/>
      <circle cx="35.5" cy="-16" r="1.6" fill="#FFC2DA"/>
    </g>
    <g class="zzz" font-family="Segoe UI, Arial, sans-serif" font-weight="800" fill="#FFFFFF" stroke="#3F82D9" stroke-width="1.4" paint-order="stroke">
      <text class="z z1" x="80" y="6" font-size="12">z</text>
      <text class="z z2" x="90" y="-7" font-size="15">z</text>
      <text class="z z3" x="101" y="-22" font-size="19">Z</text>
    </g>
  </svg>`;

  window.ChikoSprite = { markup: pet + fx };
})();
