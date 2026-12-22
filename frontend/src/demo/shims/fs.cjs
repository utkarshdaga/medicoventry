// Browser stand-in for the bits of Node's fs the backend touches.
// There is no disk in the demo: backups are skipped and admin.json is absent.
module.exports = {
  existsSync: () => true,
  mkdirSync: () => {},
  readdirSync: () => [],
  unlinkSync: () => {},
  readFileSync: () => {
    throw new Error("No file system in the browser demo");
  },
};
