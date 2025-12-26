const pool = require('../config/database');

class Resource {
    static async create({ name, description, type, capacity, location, manager_id }) {
        const [result] = await pool.execute(
            `INSERT INTO resources (name, description, type, capacity, location, manager_id) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [name, description, type, capacity, location, manager_id]
        );
        
        return this.findById(result.insertId);
    }
    
    static async findById(id) {
        const [rows] = await pool.execute(
            `SELECT r.*, u.full_name as manager_name, u.email as manager_email 
             FROM resources r 
             LEFT JOIN users u ON r.manager_id = u.id 
             WHERE r.id = ? AND r.is_active = TRUE`,
            [id]
        );
        return rows[0];
    }
    
    static async findAll(filters = {}) {
        let query = `SELECT r.*, u.full_name as manager_name 
                     FROM resources r 
                     LEFT JOIN users u ON r.manager_id = u.id 
                     WHERE r.is_active = TRUE`;
        const values = [];
        
        if (filters.type) {
            query += ' AND r.type = ?';
            values.push(filters.type);
        }
        
        if (filters.minCapacity) {
            query += ' AND r.capacity >= ?';
            values.push(filters.minCapacity);
        }
        
        query += ' ORDER BY r.name';
        
        const [rows] = await pool.execute(query, values);
        return rows;
    }
    
    static async getAvailability(resourceId, date) {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);
        
        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);
        
        const [bookings] = await pool.execute(
            `SELECT start_time, end_time, title, u.full_name as booked_by 
             FROM bookings b 
             JOIN users u ON b.user_id = u.id 
             WHERE resource_id = ? 
             AND start_time >= ? 
             AND end_time <= ? 
             AND status IN ('confirmed', 'pending') 
             ORDER BY start_time`,
            [resourceId, startOfDay, endOfDay]
        );
        
        const [blocks] = await pool.execute(
            `SELECT start_time, end_time, reason 
             FROM resource_blocks 
             WHERE resource_id = ? 
             AND start_time >= ? 
             AND end_time <= ?`,
            [resourceId, startOfDay, endOfDay]
        );
        
        return { bookings, blocks };
    }
}