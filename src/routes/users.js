const express = require('express');
const User = require('../models/User');
const { authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/profile', async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        res.json(user);
    } catch (error) {
        next(error);
    }
});

router.put('/profile', async (req, res, next) => {
    try {
        const { full_name, department } = req.body;
        const updateData = {};
        
        if (full_name) updateData.full_name = full_name;
        if (department) updateData.department = department;
        
        const user = await User.update(req.user.id, updateData);
        res.json(user);
    } catch (error) {
        next(error);
    }
});

router.get('/', authorize('admin'), async (req, res, next) => {
    try {
        const pool = require('../config/database');
        const [users] = await pool.execute(
            'SELECT id, email, full_name, department, role, created_at FROM users WHERE is_active = TRUE'
        );
        res.json(users);
    } catch (error) {
        next(error);
    }
});

module.exports = router;