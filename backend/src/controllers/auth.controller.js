import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import { Organization } from '../models/organization.model.js';
import { OrgMember } from '../models/orgMember.model.js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || '15m';
const REFRESH_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 7;
const REFERSH_MS = REFRESH_DAYS * 24 * 60 * 60 * 1000;

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: REFERSH_MS,
};

const signAccessToken = (userId) =>
    jwt.sign({ sub: String(userId) }, process.env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL })

async function getMemberships(userId) {
    const rows = await OrgMember.find({ userId, isActive: true }).populate('organizationId', 'name');
    return rows
        .filter((r) => r.organizationId)
        .map((r) => ({
            organizationId: r.organizationId._id,
            organizationName: r.organizationId.name,
            role: r.role,
        }));
}

export async function signup(req, res) {
    const { name, email, password, organizationName } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({
            success: false,
            message: 'Name must be atleast 2 characters'
        });
    }
    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
        return res.status(400).json({
            success: false,
            message: 'A valid email is required'
        });
    }
    if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return res.status(400).json({
            success: false,
            message: 'Password needs 8+ characters with a letter and a number'
        });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: cleanEmail })) {
        return res.status(409).json({
            success: false,
            message: 'Email already registered'
        });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    let user;
    try {
        user = await User.create({ name: name.trim(), email: cleanEmail, passwordHash });
    }
    catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Email already registered'
            })
        }
        throw err;
    }
    let org;
    try {
        org = await Organization.create({
            name: (typeof organizationName === 'string' && organizationName.trim()) || `${name.trim()}'s Workspace`,
            createdBy: user._id,
        });
        await OrgMember.create({ organizationId: org._id, userId: user._id, role: 'ADMIN' });
    } catch (err) {
        if (org) await Organization.deleteOne({ _id: org._id });
        await User.deleteOne({ _id: user._id });
        throw err;
    }

    res.status(201).json({
        success: true,
        data: {
            user: { id: user._id, name: user.name, email: user.email },
            organization: { id: org._id, name: org.name, role: 'ADMIN' },
        },
    });
}


export async function login(req, res) {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
        return res.status(400).json({
            success: false,
            message: 'Email and password are required'
        });
    }

    const user = await User.findOne({
        email: email.trim().toLowerCase()
    }).select('+passwordHash');

    const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    const passwordOk = Boolean(user) && passwordMatches;

    if (!passwordOk) {
        return res.status(401).json({
            success: false,
            message: 'Invalid email or password'
        })
    }

    if (!user.isActive) {
        return res.status(403).json({
            success: false,
            message: 'This account has been deactivated'
        })
    }

    const accessToken = signAccessToken(user._id);

    const rawRefresh = crypto.randomBytes(40).toString('hex');
    await RefreshToken.create({
        userId: user._id,
        tokenHash: hashToken(rawRefresh),
        familyId: crypto.randomUUID(),
        expiresAt: new Date(Date.now() + REFERSH_MS),
    });
    res.cookie('refreshToken', rawRefresh, cookieOptions);

    res.json({
        success: true,
        data: {
            user: { id: user._id, name: user.name, email: user.email },
            memberships: await getMemberships(user._id),
            accessToken,
        },
    });
}

export async function me(req, res) {
    res.json({
        success: true,
        data: {
            user: { id: req.user._id, name: req.user.name, email: req.user.email },
            memberships: await getMemberships(req.user._id),
        },
    });
}

export async function refresh(req, res) {
    const raw = req.cookies?.refreshToken;
    if (!raw) {
        return res.status(401).json({ success: false, message: 'No refresh token' });
    }

    const stored = await RefreshToken.findOne({ tokenHash: hashToken(raw) });
    if (!stored) {
        return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    if (stored.revokedAt) {
        await RefreshToken.updateMany(
            { familyId: stored.familyId, revokedAt: null },
            { revokedAt: new Date() }
        );
        res.clearCookie('refreshToken', { path: '/api/auth' });
        return res.status(401).json({ success: false, message: 'Token reuse detected. Please log in again.' });
    }

    if (stored.expiresAt < new Date()) {
        return res.status(401).json({ success: false, message: 'Refresh token expired' });
    }

    const user = await User.findById(stored.userId);
    if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: 'Account unavailable' });
    }

    stored.revokedAt = new Date();
    await stored.save();

    const newRaw = crypto.randomBytes(40).toString('hex');
    await RefreshToken.create({
        userId: user._id,
        tokenHash: hashToken(newRaw),
        familyId: stored.familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    res.cookie('refreshToken', newRaw, cookieOptions);


    res.json({ success: true, data: { accessToken: signAccessToken(user._id) } });
}

export async function logout(req, res) {
    const raw = req.cookies?.refreshToken;
    if (raw) {
        await RefreshToken.updateOne({ tokenHash: hashToken(raw), revokedAt: null }, { revokedAt: new Date() });
    }
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.json({ success: true, message: 'Logged out' });
}