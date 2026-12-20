// These addresses are public in both the static site and the generated README.
const topics = [
  ['hello', 'General questions', 'Send feedback, report a broken link or ask about the directory.'],
  ['submit', 'Submit a game', 'Include the title, a playable link and the creator’s original post.'],
  ['rights', 'Credits and removal', 'Identify the game, the image or text in question and the change you need.'],
  ['business', 'Business and press', 'Get in touch about partnerships, sponsorships or media enquiries.'],
];

export function publicContacts(env = process.env) {
  return Object.fromEntries(topics.map(([key, title, description]) => {
    const variable = `PUBLIC_${key.toUpperCase()}_EMAIL`;
    const email = env[variable]?.trim() || `${key}@awesomeastra.games`;
    // A single plain mailbox must be safe in both mailto links and Markdown.
    if (!/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email)) {
      throw Error(`Expected a public contact address in ${variable}`);
    }
    return [key, { title, description, email }];
  }));
}
