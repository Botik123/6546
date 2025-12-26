const pool = require('../config/database');

class Booking {
    static async create({ resource_id, user_id, title, description, start_time, end_time, participants = [] }) {

        const isAvailable = await this.checkAvailability(resource_id, start_time, end_time);
        
        if (!isAvailable) {
            throw new Error('Resource is not available at this time');
        }
        
        const participantsJson = JSON.stringify(participants);
        
        const [result] = await pool.execute(
            `INSERT INTO bookings 
             (resource_id, user_id, title, description, start_time, end_time, participants) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [resource_id, user_id, title, description, start_time, end_time, participantsJson]
        );
        
        return this.findById(result.insertId);
    }
    
    static async findById(id) {
        const [rows] = await pool.execute(
            `SELECT b.*, r.name as resource_name, r.type as resource_type, 
             u.full_name as user_name, u.email as user_email 
             FROM bookings b 
             JOIN resources r ON b.resource_id = r.id 
             JOIN users u ON b.user_id = u.id 
             WHERE b.id = ?`,
            [id]
        );
        
        if (rows[0]) {
            rows[0].participants = JSON.parse(rows[0].participants || '[]');
        }
        
        return rows[0];
    }
    
    static async checkAvailability(resourceId, startTime, endTime, excludeBookingId = null) {
        let query = `SELECT COUNT(*) as count 
                     FROM bookings 
                     WHERE resource_id = ? 
                     AND status IN ('confirmed', 'pending') 
                     AND (
                         (start_time < ? AND end_time > ?) OR
                         (start_time >= ? AND start_time < ?)
                     )`;
        
        const values = [resourceId, endTime, startTime, startTime, endTime];
        
        if (excludeBookingId) {
            query += ' AND id != ?';
            values.push(excludeBookingId);
        }
        
        const [rows] = await pool.execute(query, values);

        const [blockRows] = await pool.execute(
            `SELECT COUNT(*) as count 
             FROM resource_blocks 
             WHERE resource_id = ? 
             AND (
                 (start_time < ? AND end_time > ?) OR
                 (start_time >= ? AND start_time < ?)
             )`,
            [resourceId, endTime, startTime, startTime, endTime]
        );
        
        return rows[0].count === 0 && blockRows[0].count === 0;
    }
    
    static async findByUser(userId, filters = {}) {
        let query = `SELECT b.*, r.name as resource_name, r.type as resource_type 
                     FROM bookings b 
                     JOIN resources r ON b.resource_id = r.id 
                     WHERE b.user_id = ?`;
        
        const values = [userId];
        
        if (filters.status) {
            query += ' AND b.status = ?';
            values.push(filters.status);
        }
        
        if (filters.startDate) {
            query += ' AND DATE(b.start_time) >= ?';
            values.push(filters.startDate);
        }
        
        if (filters.endDate) {
            query += ' AND DATE(b.start_time) <= ?';
            values.push(filters.endDate);
        }
        
        query += ' ORDER BY b.start_time DESC';
        
        const [rows] = await pool.execute(query, values);
        
        return rows.map(row => {
            if (row.participants) {
                row.participants = JSON.parse(row.participants);
            }
            return row;
        });
    }
}