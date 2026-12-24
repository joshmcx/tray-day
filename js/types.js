// The named types you move up to every few upgrade levels.
// To add one: add a name and icon here, and a shape in view.js for sleds and slingshots.
{
  const sling = (post, band, extra = '') => `<path d="M14 6l13 18L40 6M27 23v18" fill="none" stroke="${post}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8q15 22 30 0" fill="none" stroke="${band}" stroke-width="4"/>${extra}`;
  // Second time round the list everything is golden, then neon, then cosmic.
  TD.finishes = [
    { name: 'Golden', color: '#ffc526', icon: 'sepia(1) saturate(4) hue-rotate(5deg)' },
    { name: 'Neon', color: '#28ffb0', icon: 'saturate(3) hue-rotate(110deg) brightness(1.15)' },
    { name: 'Cosmic', color: '#8a3fe0', icon: 'saturate(2) hue-rotate(230deg) brightness(.8)' }
  ];

  TD.types = {
    sling: [
      { name: 'Twigs', icon: sling('#b4612f', '#4a1f3d') },
      { name: 'Timber', icon: sling('#5a2540', '#d9402f') },
      { name: 'Steel', icon: sling('#8fa39a', '#d9402f') },
      { name: 'Big springs', icon: sling('#f7b733', '#8a2c43') },
      { name: 'Rocket rig', short: 'rocket', icon: sling('#8a2c43', '#7cc4ba', '<path d="M9 9l5-9 5 9zM35 9l5-9 5 9z" fill="#d9402f"/>') }
    ],
    sled: [
      { name: 'Lunch tray', icon: '<path d="M5 20l9-9h26l9 9-7 15H12z" fill="#1f7f86"/><path d="M12 21l5-5h20l5 5-4 9H16z" fill="#4fa3a3"/>' },
      { name: 'Snow tube', icon: '<ellipse cx="27" cy="23" rx="17" ry="11" fill="none" stroke="#d9402f" stroke-width="10"/><path d="M12 15l6 6M42 15l-6 6M22 37l1-7M33 37l-2-7" stroke="#fff" stroke-width="4"/>' },
      { name: 'Toboggan', icon: '<path d="M6 34h38q7-1 6-10-1-7-7-7" fill="none" stroke="#b4612f" stroke-width="7" stroke-linecap="round"/><path d="M14 27v8M27 27v8" stroke="#4a1f3d" stroke-width="4"/>' },
      { name: 'Bobsled', icon: '<path d="M4 28V16h20l6 6q16 1 20 9H8z" fill="#1f7f86"/><path d="M8 38h36l5-5" fill="none" stroke="#3a1733" stroke-width="4" stroke-linecap="round"/><path d="M9 22h14" stroke="#f7b733" stroke-width="4"/>' },
      { name: 'Hover sled', short: 'hover', icon: '<ellipse cx="27" cy="33" rx="21" ry="5" fill="#7cc4ba"/><path d="M4 26q23-24 46 0-23 9-46 0z" fill="#8a2c43"/><circle cx="27" cy="19" r="5" fill="#f7b733"/>' }
    ],
    boost: [
      { name: 'Sparkler', icon: '<path d="M10 40L32 15" stroke="#6b2f52" stroke-width="4"/><path d="M36 1v20M26 11h20M29 4l14 14M43 4L29 18" stroke="#f7b733" stroke-width="3"/>' },
      { name: 'Firecracker', icon: '<rect x="18" y="13" width="18" height="28" rx="3" fill="#d9402f"/><path d="M18 21h18M18 33h18" stroke="#f7b733" stroke-width="4"/><path d="M27 13q0-9 9-9" fill="none" stroke="#3a1733" stroke-width="3"/>' },
      { name: 'Rocket', icon: '<path d="M18 15q9-18 18 0v18H18z" fill="#8fa39a"/><path d="M18 15q9-18 18 0z" fill="#d9402f"/><path d="M18 25l-8 11h8zM36 25l8 11h-8z" fill="#d9402f"/><path d="M22 34h10l-5 9z" fill="#f7b733"/>' },
      { name: 'Jet pack', icon: '<rect x="11" y="6" width="13" height="25" rx="6" fill="#1d5560"/><rect x="30" y="6" width="13" height="25" rx="6" fill="#1d5560"/><path d="M23 17h8" stroke="#3a1733" stroke-width="5"/><path d="M13 32h9l-4 11zM32 32h9l-4 11z" fill="#f08a2c"/>' },
      { name: 'Comet', icon: '<path d="M5 41L26 9l16 16z" fill="#7cc4ba"/><circle cx="35" cy="16" r="12" fill="#8a2c43"/><circle cx="37" cy="14" r="6" fill="#f7b733"/>' }
    ],
    income: [
      { name: 'Pocket change', icon: '<g fill="#f7b733" stroke="#b4612f" stroke-width="3"><circle cx="19" cy="28" r="11"/><circle cx="35" cy="18" r="11"/></g>' },
      { name: 'Piggy bank', icon: '<ellipse cx="26" cy="24" rx="18" ry="13" fill="#e78981"/><path d="M15 34v7M35 34v7" stroke="#e78981" stroke-width="6"/><rect x="41" y="19" width="8" height="10" rx="3" fill="#c4523f"/><path d="M21 14h10" stroke="#8a2c43" stroke-width="3"/>' },
      { name: 'Cash box', icon: '<rect x="7" y="14" width="40" height="26" rx="4" fill="#1f7f86"/><path d="M19 14V7h16v7" fill="none" stroke="#3a1733" stroke-width="4"/><circle cx="27" cy="27" r="6" fill="#f7b733"/>' },
      { name: 'Bank vault', icon: '<rect x="7" y="3" width="40" height="38" rx="5" fill="#8fa39a"/><circle cx="27" cy="22" r="12" fill="#1d5560"/><path d="M27 13v18M18 22h18" stroke="#f7b733" stroke-width="4"/>' },
      { name: 'Gold mine', icon: '<path d="M3 41L18 9l9 12 7-9 17 29z" fill="#6b2f52"/><path d="M19 41V30a8 8 0 0116 0v11z" fill="#3a1733"/><g fill="#f7b733"><circle cx="23" cy="38" r="4"/><circle cx="31" cy="38" r="4"/><circle cx="27" cy="33" r="4"/></g>' }
    ]
  };
}
