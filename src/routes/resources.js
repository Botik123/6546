const express = require('express');
const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const { authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res, next) => {
    try {
        const filters = {
            type: req.query.type,
            minCapacity: req.query.minCapacity
        };
        
        const resources = await Resource.findAll(filters);
        res.json(resources);
    } catch (error) {
        next(error);
    }
});

router.get('/:id', async (req, res, next) => {
    try {
        const resource = await Resource.findById(req.params.id);
        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }
        res.json(resource);
    } catch (error) {
        next(error);
    }
});

router.get('/:id/availability', async (req, res, next) => {
    try {
        const { date } = req.query;
        if (!date) {
            return res.status(400).json({ message: 'Date parameter is required' });
        }
        
        const availability = await Resource.getAvailability(req.params.id, date);
        res.json(availability);
    } catch (error) {
        next(error);
    }
});

router.post('/', authorize('manager', 'admin'), async (req, res, next) => {
    try {
        const resource = await Resource.create({
            ...req.body,
            manager_id: req.body.manager_id || req.user.id
        });
        
        res.status(201).json(resource);
    } catch (error) {
        next(error);
    }
});

router.post('/:id/check-availability', async (req, res, next) => {
    try {
        const { start_time, end_time } = req.body;
        
        if (!start_time || !end_time) {
            return res.status(400).json({ message: 'Start and end times are required' });
        }
        
        const isAvailable = await Booking.checkAvailability(
            req.params.id,
            new Date(start_time),
            new Date(end_time)
        );
        
        res.json({ available: isAvailable });
    } catch (error) {
        next(error);
    }
});

module.exports = router;