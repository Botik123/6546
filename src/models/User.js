const pool = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
    static async create({ email, password, full_name, department, role = 'user' }) {
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const [result] = await pool.execute(
            'INSERT INTO users (email, password, full_name, department, role) VALUES (?, ?, ?, ?, ?)',
            [email, hashedPassword, full_name, department, role]
        );
        
        return this.findById(result.insertId);
    }
    
    static async findById(id) {
        const [rows] = await pool.execute(
            'SELECT id, email, full_name, department, role, created_at FROM users WHERE id = ? AND is_active = TRUE',
            [id]
        );
        return rows[0];
    }
    
    static async findByEmail(email) {
        const [rows] = await pool.execute(
            'SELECT * FROM users WHERE email = ? AND is_active = TRUE',
            [email]
        );
        return rows[0];
    }
    
    static async verifyPassword(password, hashedPassword) {
        return await bcrypt.compare(password, hashedPassword);
    }
    
    static async update(id, data) {
        const fields = [];
        const values = [];
        
        Object.keys(data).forEach(key => {
            fields.push(`${key} = ?`);
            values.push(data[key]);
        });
        
        if (fields.length === 0) return this.findById(id);
        
        values.push(id);
        
        await pool.execute(
            `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
            values
        );
        
        return this.findById(id);
    }
}