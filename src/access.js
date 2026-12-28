const ranks = { guest: 0, user: 1, admin: 2 };
const needed = {
  eject: "user",
  upload: "user",
  deck: "user",
  power: "user",
  music: "user",
  removeAnimation: "admin",
  requests: "admin",
  devices: "admin",
  terminal: "admin",
};

export function allowed(role, feature) {
  return ranks[role] >= ranks[needed[feature] ?? "guest"];
}
