function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;

  let message = err.message;
  if (status === 500) {
    message = 'Something went wrong. Please try again later.';
  }

  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
