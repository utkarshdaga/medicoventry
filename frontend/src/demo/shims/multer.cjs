// Browser stand-in for multer: the demo engine puts the uploaded file on
// req.file itself, so the middleware just passes through.
function multer() {
  return { single: () => (req, res, next) => next() };
}
multer.memoryStorage = () => null;
module.exports = multer;
