const router = require('express').Router();
const controller = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/authenticate');

router.post('/register', controller.register);
router.post('/login', controller.login);
router.get('/me', authenticate, controller.currentAccount);

module.exports = router;