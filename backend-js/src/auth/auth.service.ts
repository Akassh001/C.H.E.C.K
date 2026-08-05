import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { PostgresService } from '../services/postgres.service';

const TOKEN_EXPIRY = '7d';
const SALT_ROUNDS = 10;

export interface AuthUser {
  id: string;
  email: string;
}

@Injectable()
export class AuthService {
  // Read lazily (not as a module-level const): app.module.ts's dotenv.config()
  // runs after this file's imports are evaluated, so a module-level constant
  // would permanently capture `undefined` here.
  private readonly jwtSecret: string;

  constructor(private readonly db: PostgresService) {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not set — refusing to start with an insecure default.');
    }
    this.jwtSecret = process.env.JWT_SECRET;
  }

  private signToken(user: AuthUser): string {
    return jwt.sign({ sub: user.id, email: user.email }, this.jwtSecret, { expiresIn: TOKEN_EXPIRY });
  }

  verifyToken(token: string): AuthUser {
    try {
      const payload = jwt.verify(token, this.jwtSecret) as { sub: string; email: string };
      return { id: payload.sub, email: payload.email };
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  async register(email: string, password: string) {
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }
    if (password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { rows: existing } = await this.db.client.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.length > 0) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const { rows } = await this.db.client.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [normalizedEmail, passwordHash]
    );
    const user: AuthUser = rows[0];
    return { token: this.signToken(user), user };
  }

  async login(email: string, password: string) {
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { rows } = await this.db.client.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [normalizedEmail]
    );
    if (rows.length === 0) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const match = await bcrypt.compare(password, rows[0].password_hash);
    if (!match) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user: AuthUser = { id: rows[0].id, email: rows[0].email };
    return { token: this.signToken(user), user };
  }

  async getUser(id: string): Promise<AuthUser> {
    const { rows } = await this.db.client.query('SELECT id, email FROM users WHERE id = $1', [id]);
    if (rows.length === 0) {
      throw new UnauthorizedException('User no longer exists');
    }
    return rows[0];
  }
}
