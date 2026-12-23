// Bölüm başlıkları: menüdeki ad, `nav` satırında `heading` yazılıysa o (src/content.server.js ile aynı).
export const bolumBasliklari = ({ nav }) => Object.fromEntries(nav.map(({ id, title, heading }) => [id, { heading: heading ?? title }]));
