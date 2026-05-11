import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createUser, getUserByEmail } from '@/lib/db';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, email, password } = body;

    console.log('Register attempt:', { username, email });

    if (!username || !email || !password) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json({ error: 'User with this email already exists' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const id = generateId();

    console.log('Creating user:', id, username, email);
    await createUser(id, username, email, passwordHash);
    console.log('User created successfully');

    return NextResponse.json({ success: true, userId: id });
  } catch (error) {
    console.error('Register error:', error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: 'Failed to register', details: message }, { status: 500 });
  }
}
