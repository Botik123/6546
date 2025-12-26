const express = require('express');
const Booking = require('../models/Booking');
const Resource = require('../models/Resource');
const emailService = require('../services/emailService');
const { authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', async (req, res, next) => {
    try {
        const { resource_id, title, description, start_time, end_time, participants = [] } = req.body;

        const resource = await Resource.findById(resource_id);
        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }
        
        const booking = await Booking.create({
            resource_id,
            user_id: req.user.id,
            title,
            description,
            start_time: new Date(start_time),
            end_time: new Date(end_time),
            participants
        });

        try {
            await emailService.sendBookingConfirmation(booking, participants);
        } catch (emailError) {
            console.error('Failed to send email:', emailError);

        }
        
        res.status(201).json(booking);
    } catch (error) {
        next(error);
    }
});

router.get('/my-bookings', async (req, res, next) => {
    try {
        const filters = {
            status: req.query.status,
            startDate: req.query.startDate,
            endDate: req.query.endDate
        };
        
        const bookings = await Booking.findByUser(req.user.id, filters);
        res.json(bookings);
    } catch (error) {
        next(error);
    }
});

router.get('/:id', async (req, res, next) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.user_id !== req.user.id && req.user.role === 'user') {
            return res.status(403).json({ message: 'Access denied' });
        }
        
        res.json(booking);
    } catch (error) {
        next(error);
    }
});

router.patch('/:id/cancel', async (req, res, next) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.user_id !== req.user.id && req.user.role === 'user') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const pool = require('../config/database');
        await pool.execute(
            'UPDATE bookings SET status = "cancelled" WHERE id = ?',
            [req.params.id]
        );
        
        booking.status = 'cancelled';

        try {
            await emailService.sendBookingCancellation(booking, booking.participants || []);
        } catch (emailError) {
            console.error('Failed to send cancellation email:', emailError);
        }
        
        res.json({ message: 'Booking cancelled successfully', booking });
    } catch (error) {
        next(error);
    }
});

router.get('/resource/:resourceId', authorize('manager', 'admin'), async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        
        let query = `SELECT b.*, u.full_name as user_name, u.email as user_email 
                     FROM bookings b 
                     JOIN users u ON b.user_id = u.id 
                     WHERE b.resource_id = ?`;
        
        const values = [req.params.resourceId];
        
        if (startDate) {
            query += ' AND DATE(b.start_time) >= ?';
            values.push(startDate);
        }
        
        if (endDate) {
            query += ' AND DATE(b.start_time) <= ?';
            values.push(endDate);
        }
        
        query += ' ORDER BY b.start_time DESC';
        
        const pool = require('../config/database');
        const [rows] = await pool.execute(query, values);
        
        const bookings = rows.map(row => {
            if (row.participants) {
                row.participants = JSON.parse(row.participants);
            }
            return row;
        });
        
        res.json(bookings);
    } catch (error) {
        next(error);
    }
});

module.exports = router;