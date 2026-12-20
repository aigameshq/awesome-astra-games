// The original Cloud gamepad and sparkle, recolored for each theme.
const colors = {
  pixel:  { body: '#ffcb46', keys: '#10121a', button: '#ba4714', sparkle: '#fff0ad' },
  cinema: { body: '#cefb45', keys: '#0b0d0e', button: '#4b7510', sparkle: '#fafaf8' },
  press:  { body: '#db3610', keys: '#fffaf2', button: '#ffcf53', sparkle: '#181815' },
  cloud:  { body: '#8155ed', keys: '#ffffff', button: '#ffca58', sparkle: '#ffb530' },
};

export function gamepad(theme) {
  const { body, keys, button, sparkle } = colors[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 45">
  <path fill="${body}" d="M7 15C10 8 17 9 24 10s14-2 17 6c4 9 8 21 1 24-6 3-9-6-13-6H19c-5 0-7 9-13 6-7-3-3-16 1-25Z"/>
  <path d="M14 18v10m-5-5h10" stroke="${keys}" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="31" cy="25" r="2.7" fill="${button}"/>
  <circle cx="37" cy="20" r="2.7" fill="${keys}"/>
  <path d="M37 0q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6" fill="${sparkle}"/>
</svg>
`;
}
