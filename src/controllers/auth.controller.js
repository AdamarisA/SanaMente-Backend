const auth = require('../models/auth.models');

async function register(req, res, next) {
  try {
    const user = await auth.createAccount(req.body);
    res.status(201).json({ user });
  } catch (error) { next(error); }
}

async function login(req, res, next) {
  try { res.json(await auth.signIn(req.body)); } catch (error) { next(error); }
}

async function currentAccount(req, res) {
  res.json({ user: req.account });
}

module.exports = { currentAccount, login, register };