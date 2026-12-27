/**
 * Vercel Serverless Function Entry Point
 * Exports the Express application without calling app.listen().
 */
const app = require('../src/app');

module.exports = app;
