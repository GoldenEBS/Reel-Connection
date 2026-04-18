from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, Query
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import httpx


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="Reel Connection API")
api_router = APIRouter(prefix="/api")


# =========================
# MODELS
# =========================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    auth_provider: str = "email"  # "email" or "google"
    onboarding_complete: bool = False
    created_at: datetime


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class SessionRequest(BaseModel):
    session_id: str


class AuthResponse(BaseModel):
    session_token: str
    user: User


class Profile(BaseModel):
    user_id: str
    name: str
    age: Optional[int] = None
    gender: Optional[str] = None
    orientation: Optional[str] = None
    location: Optional[str] = None
    bio: Optional[str] = None
    relationship_intent: Optional[str] = None
    work_style: Optional[str] = None
    travel_frequency: Optional[str] = None
    currently_working_on: Optional[str] = None
    portfolio_url: Optional[str] = None
    roles: List[str] = []
    industries: List[str] = []
    photos: List[Dict[str, Any]] = []  # [{id, data, order}]
    prompt_answers: List[Dict[str, str]] = []  # [{prompt_id, question, answer}]
    preferences: Dict[str, Any] = {}  # {min_age, max_age, preferred_genders, etc}
    onboarding_complete: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    orientation: Optional[str] = None
    location: Optional[str] = None
    bio: Optional[str] = None
    relationship_intent: Optional[str] = None
    work_style: Optional[str] = None
    travel_frequency: Optional[str] = None
    currently_working_on: Optional[str] = None
    portfolio_url: Optional[str] = None
    roles: Optional[List[str]] = None
    industries: Optional[List[str]] = None
    photos: Optional[List[Dict[str, Any]]] = None
    prompt_answers: Optional[List[Dict[str, str]]] = None
    preferences: Optional[Dict[str, Any]] = None


class LikeRequest(BaseModel):
    liked_user_id: str


class LikeResponse(BaseModel):
    is_match: bool
    match_id: Optional[str] = None


class MessageRequest(BaseModel):
    match_id: str
    message_text: str


class Message(BaseModel):
    id: str
    match_id: str
    sender_id: str
    message_text: str
    created_at: datetime


class ReportRequest(BaseModel):
    reported_user_id: str
    reason: str
    details: Optional[str] = None


class BlockRequest(BaseModel):
    blocked_user_id: str


# =========================
# AUTH HELPERS
# =========================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def generate_session_token() -> str:
    return f"sess_{uuid.uuid4().hex}{uuid.uuid4().hex}"


async def create_session(user_id: str) -> str:
    token = generate_session_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc)
    })
    return token


async def get_current_user(authorization: Optional[str] = Header(None)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

    token = authorization.replace("Bearer ", "", 1).strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")

    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")

    return User(**user_doc)


# =========================
# SEED DATA
# =========================

SEED_ROLES = [
    "Filmmaker", "Videographer", "Editor", "Photographer",
    "Producer", "Actor", "Writer", "Designer", "Audio Engineer"
]

SEED_INDUSTRIES = [
    "Film", "Music Videos", "Commercial", "Social Content",
    "Podcasting", "Events", "TV/Streaming"
]

SEED_PROMPTS = [
    {"id": "prompt_1", "question": "My creative life looks like..."},
    {"id": "prompt_2", "question": "Perfect date after a shoot..."},
    {"id": "prompt_3", "question": "One film I love and why..."},
    {"id": "prompt_4", "question": "What I need in a partner during crunch time..."},
    {"id": "prompt_5", "question": "The project I'm most proud of..."},
]


async def seed_database():
    """Seed roles, industries, prompts if they don't exist."""
    roles_count = await db.roles.count_documents({})
    if roles_count == 0:
        await db.roles.insert_many([
            {"id": f"role_{i}", "name": name, "order": i}
            for i, name in enumerate(SEED_ROLES)
        ])

    industries_count = await db.industries.count_documents({})
    if industries_count == 0:
        await db.industries.insert_many([
            {"id": f"industry_{i}", "name": name, "order": i}
            for i, name in enumerate(SEED_INDUSTRIES)
        ])

    prompts_count = await db.prompts.count_documents({})
    if prompts_count == 0:
        await db.prompts.insert_many([{**p, "order": i} for i, p in enumerate(SEED_PROMPTS)])

    # Seed demo users if empty OR if any still have old (non-allowed) cities
    demo_count = await db.users.count_documents({"is_demo": True})
    needs_reseed = demo_count > 0 and await db.profiles.count_documents(
        {"is_demo": True, "location": {"$nin": ALLOWED_CITIES}}
    ) > 0
    if needs_reseed:
        logger.info("Demo users have legacy cities — wiping and re-seeding with allowed cities only.")
        demo_users = await db.users.find({"is_demo": True}, {"_id": 0, "user_id": 1}).to_list(10000)
        demo_ids = [u["user_id"] for u in demo_users]
        await db.users.delete_many({"is_demo": True})
        await db.profiles.delete_many({"is_demo": True})
        # Clean up any likes/matches/messages referencing demo users
        await db.likes.delete_many({"$or": [{"liker_id": {"$in": demo_ids}}, {"liked_id": {"$in": demo_ids}}]})
        await db.matches.delete_many({"$or": [{"user1_id": {"$in": demo_ids}}, {"user2_id": {"$in": demo_ids}}]})
        demo_count = 0

    if demo_count == 0:
        await seed_demo_users()


ALLOWED_CITIES = ["Pittsburgh, PA", "Austin, TX", "Atlanta, GA"]


DEMO_PROFILES = [
    {
        "name": "Aurora Silva",
        "age": 28,
        "gender": "Female",
        "orientation": "Straight",
        "location": "Austin, TX",
        "bio": "DP with a love for shadows. Currently shooting an indie thriller in the hill country.",
        "relationship_intent": "Long-term",
        "work_style": "Freelance",
        "travel_frequency": "High",
        "roles": ["Filmmaker", "Videographer"],
        "industries": ["Film", "Commercial"],
        "currently_working_on": "Neon-lit thriller feature",
        "prompt_answers": [
            {"prompt_id": "prompt_1", "question": "My creative life looks like...", "answer": "Dawn coffee, dusty lenses, and magic hour obsession."},
            {"prompt_id": "prompt_3", "question": "One film I love and why...", "answer": "In the Mood for Love — every frame is a poem."},
        ],
        "photo_seed": "woman-filmmaker"
    },
    {
        "name": "Marcus Chen",
        "age": 31,
        "gender": "Male",
        "orientation": "Straight",
        "location": "Pittsburgh, PA",
        "bio": "Sound designer for indie films. I hear the world in layers.",
        "relationship_intent": "Short-term",
        "work_style": "Agency",
        "travel_frequency": "Medium",
        "roles": ["Audio Engineer", "Editor"],
        "industries": ["Film", "Podcasting"],
        "currently_working_on": "Season 2 of a narrative podcast",
        "prompt_answers": [
            {"prompt_id": "prompt_2", "question": "Perfect date after a shoot...", "answer": "Ramen, then vinyl at some dim basement bar."},
        ],
        "photo_seed": "man-editor"
    },
    {
        "name": "Zara Okonkwo",
        "age": 26,
        "gender": "Female",
        "orientation": "Bi",
        "location": "Atlanta, GA",
        "bio": "Music video director. Color stories, big feelings.",
        "relationship_intent": "Long-term",
        "work_style": "Freelance",
        "travel_frequency": "High",
        "roles": ["Filmmaker", "Designer"],
        "industries": ["Music Videos", "Commercial"],
        "currently_working_on": "A surrealist rap visual",
        "prompt_answers": [
            {"prompt_id": "prompt_4", "question": "What I need in a partner during crunch time...", "answer": "Quiet company and good takeout."},
        ],
        "photo_seed": "woman-director"
    },
    {
        "name": "Theo Laurent",
        "age": 34,
        "gender": "Male",
        "orientation": "Straight",
        "location": "Atlanta, GA",
        "bio": "Producer chasing stories that matter. Currently prepping a documentary in the South.",
        "relationship_intent": "Long-term",
        "work_style": "On-set heavy",
        "travel_frequency": "High",
        "roles": ["Producer", "Writer"],
        "industries": ["Film", "TV/Streaming"],
        "currently_working_on": "Documentary about master craftsmen",
        "prompt_answers": [
            {"prompt_id": "prompt_5", "question": "The project I'm most proud of...", "answer": "A 10-minute short that lost me money and changed my life."},
        ],
        "photo_seed": "man-producer"
    },
    {
        "name": "Isla Reyes",
        "age": 29,
        "gender": "Female",
        "orientation": "Straight",
        "location": "Austin, TX",
        "bio": "Stills and motion photographer for fashion. Obsessed with analog film.",
        "relationship_intent": "Casual",
        "work_style": "Freelance",
        "travel_frequency": "Medium",
        "roles": ["Photographer"],
        "industries": ["Commercial", "Social Content"],
        "currently_working_on": "Editorial series on night workers",
        "prompt_answers": [
            {"prompt_id": "prompt_1", "question": "My creative life looks like...", "answer": "A darkroom at 2am with cold coffee."},
        ],
        "photo_seed": "woman-photographer"
    },
    {
        "name": "Jasper Wolfe",
        "age": 33,
        "gender": "Male",
        "orientation": "Gay",
        "location": "Austin, TX",
        "bio": "Actor / writer. I wrote my last short on a napkin at a gas station.",
        "relationship_intent": "Long-term",
        "work_style": "Freelance",
        "travel_frequency": "Low",
        "roles": ["Actor", "Writer"],
        "industries": ["Film", "TV/Streaming"],
        "currently_working_on": "A one-act play about grief",
        "prompt_answers": [
            {"prompt_id": "prompt_3", "question": "One film I love and why...", "answer": "Paris, Texas — the loneliest colors in cinema."},
        ],
        "photo_seed": "man-actor"
    },
    {
        "name": "Nina Volkov",
        "age": 27,
        "gender": "Female",
        "orientation": "Straight",
        "location": "Pittsburgh, PA",
        "bio": "Editor for documentary. I find the story in the silence.",
        "relationship_intent": "Long-term",
        "work_style": "Remote",
        "travel_frequency": "Low",
        "roles": ["Editor"],
        "industries": ["Film", "TV/Streaming"],
        "currently_working_on": "Editing a 6-part doc series",
        "prompt_answers": [
            {"prompt_id": "prompt_4", "question": "What I need in a partner during crunch time...", "answer": "Zero drama, maximum tea."},
        ],
        "photo_seed": "woman-editor"
    },
    {
        "name": "Kai Mendoza",
        "age": 30,
        "gender": "Male",
        "orientation": "Bi",
        "location": "Atlanta, GA",
        "bio": "Art director for brands you've heard of. I collect typefaces.",
        "relationship_intent": "Long-term",
        "work_style": "Agency",
        "travel_frequency": "Medium",
        "roles": ["Designer"],
        "industries": ["Commercial", "Social Content"],
        "currently_working_on": "Rebrand for a skincare startup",
        "prompt_answers": [
            {"prompt_id": "prompt_2", "question": "Perfect date after a shoot...", "answer": "Walk the Beltline and argue about kerning."},
        ],
        "photo_seed": "man-designer"
    },
    {
        "name": "Sienna Park",
        "age": 25,
        "gender": "Female",
        "orientation": "Straight",
        "location": "Pittsburgh, PA",
        "bio": "Actor and voice artist. Bilingual storytelling.",
        "relationship_intent": "Casual",
        "work_style": "Freelance",
        "travel_frequency": "High",
        "roles": ["Actor"],
        "industries": ["Film", "TV/Streaming", "Podcasting"],
        "currently_working_on": "An anime dub and a pilot",
        "prompt_answers": [
            {"prompt_id": "prompt_1", "question": "My creative life looks like...", "answer": "Airports, scripts, and overpriced matcha."},
        ],
        "photo_seed": "woman-actor"
    },
    {
        "name": "Dmitri Volkov",
        "age": 36,
        "gender": "Male",
        "orientation": "Straight",
        "location": "Austin, TX",
        "bio": "Cinematographer. I've shot in 14 countries and still get nervous on set.",
        "relationship_intent": "Long-term",
        "work_style": "On-set heavy",
        "travel_frequency": "High",
        "roles": ["Videographer", "Filmmaker"],
        "industries": ["Film", "Commercial"],
        "currently_working_on": "A spec commercial in Big Bend",
        "prompt_answers": [
            {"prompt_id": "prompt_5", "question": "The project I'm most proud of...", "answer": "A music video shot entirely on expired 16mm."},
        ],
        "photo_seed": "man-cinematographer"
    },
    {
        "name": "Lila Harper",
        "age": 28,
        "gender": "Female",
        "orientation": "Straight",
        "location": "Atlanta, GA",
        "bio": "Producer / writer. Love a good cold open.",
        "relationship_intent": "Long-term",
        "work_style": "Agency",
        "travel_frequency": "Medium",
        "roles": ["Producer", "Writer"],
        "industries": ["TV/Streaming", "Podcasting"],
        "currently_working_on": "Pilot for a prestige drama",
        "prompt_answers": [
            {"prompt_id": "prompt_3", "question": "One film I love and why...", "answer": "The Handmaiden — a masterclass in structure."},
        ],
        "photo_seed": "woman-producer"
    },
    {
        "name": "Ravi Patel",
        "age": 32,
        "gender": "Male",
        "orientation": "Straight",
        "location": "Pittsburgh, PA",
        "bio": "Director of photography. I chase light for a living.",
        "relationship_intent": "Long-term",
        "work_style": "Freelance",
        "travel_frequency": "High",
        "roles": ["Filmmaker", "Photographer"],
        "industries": ["Film", "Music Videos"],
        "currently_working_on": "A regional musical drama",
        "prompt_answers": [
            {"prompt_id": "prompt_2", "question": "Perfect date after a shoot...", "answer": "Street food, then stars from a rooftop."},
        ],
        "photo_seed": "man-dp"
    }
]

# Cinematic portrait placeholders (used as base64 data URIs - we'll use picsum URLs as a stand-in since base64 encoding is too heavy for seed data, fetched as remote images)
# We'll generate simple gradient placeholders with initials as fallback
DEMO_PHOTO_URLS = {
    "woman-filmmaker": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80",
    "man-editor": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80",
    "woman-director": "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=800&q=80",
    "man-producer": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&q=80",
    "woman-photographer": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=800&q=80",
    "man-actor": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&q=80",
    "woman-editor": "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800&q=80",
    "man-designer": "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&q=80",
    "woman-actor": "https://images.unsplash.com/photo-1545912452-8aea7e25a3d3?w=800&q=80",
    "man-cinematographer": "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=800&q=80",
    "woman-producer": "https://images.unsplash.com/photo-1596815064285-45ed8a9c0463?w=800&q=80",
    "man-dp": "https://images.unsplash.com/photo-1552058544-f2b08422138a?w=800&q=80",
}


async def seed_demo_users():
    """Create demo users so Discovery feed has content."""
    for profile in DEMO_PROFILES:
        user_id = f"demo_{uuid.uuid4().hex[:12]}"
        now = datetime.now(timezone.utc)

        await db.users.insert_one({
            "user_id": user_id,
            "email": f"{profile['name'].lower().replace(' ', '.')}@setmatch.demo",
            "name": profile["name"],
            "auth_provider": "demo",
            "is_demo": True,
            "onboarding_complete": True,
            "created_at": now
        })

        photo_url = DEMO_PHOTO_URLS.get(profile["photo_seed"], "")
        photos = [{"id": f"photo_{uuid.uuid4().hex[:8]}", "url": photo_url, "order": 0}] if photo_url else []

        await db.profiles.insert_one({
            "user_id": user_id,
            "name": profile["name"],
            "age": profile["age"],
            "gender": profile["gender"],
            "orientation": profile["orientation"],
            "location": profile["location"],
            "bio": profile["bio"],
            "relationship_intent": profile["relationship_intent"],
            "work_style": profile["work_style"],
            "travel_frequency": profile["travel_frequency"],
            "currently_working_on": profile["currently_working_on"],
            "portfolio_url": None,
            "roles": profile["roles"],
            "industries": profile["industries"],
            "photos": photos,
            "prompt_answers": profile["prompt_answers"],
            "preferences": {},
            "onboarding_complete": True,
            "is_demo": True,
            "created_at": now,
            "updated_at": now
        })


# =========================
# AUTH ROUTES
# =========================

@api_router.post("/auth/register", response_model=AuthResponse)
async def register(payload: RegisterRequest):
    existing = await db.users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user_id = f"user_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)

    user_doc = {
        "user_id": user_id,
        "email": payload.email.lower(),
        "name": payload.name,
        "password_hash": hash_password(payload.password),
        "auth_provider": "email",
        "onboarding_complete": False,
        "created_at": now
    }
    await db.users.insert_one(user_doc)

    # Create bare profile
    await db.profiles.insert_one({
        "user_id": user_id,
        "name": payload.name,
        "onboarding_complete": False,
        "photos": [],
        "roles": [],
        "industries": [],
        "prompt_answers": [],
        "preferences": {},
        "created_at": now,
        "updated_at": now
    })

    token = await create_session(user_id)
    user_clean = {k: v for k, v in user_doc.items() if k != "password_hash"}
    return AuthResponse(session_token=token, user=User(**user_clean))


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(payload: LoginRequest):
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="This account uses Google sign-in")

    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = await create_session(user["user_id"])
    user_clean = {k: v for k, v in user.items() if k not in ["password_hash", "_id"]}
    return AuthResponse(session_token=token, user=User(**user_clean))


@api_router.post("/auth/google/session", response_model=AuthResponse)
async def google_session(payload: SessionRequest):
    """Process session_id from Emergent Auth and create/login user."""
    async with httpx.AsyncClient() as http_client:
        response = await http_client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": payload.session_id},
            timeout=10.0
        )
        if response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session ID")
        session_data = response.json()

    email = session_data["email"].lower()
    name = session_data.get("name", "")
    picture = session_data.get("picture")

    existing = await db.users.find_one({"email": email})
    if existing:
        user_id = existing["user_id"]
        # Update picture if empty
        if picture and not existing.get("picture"):
            await db.users.update_one({"user_id": user_id}, {"$set": {"picture": picture}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        now = datetime.now(timezone.utc)
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "auth_provider": "google",
            "onboarding_complete": False,
            "created_at": now
        })
        await db.profiles.insert_one({
            "user_id": user_id,
            "name": name,
            "onboarding_complete": False,
            "photos": [],
            "roles": [],
            "industries": [],
            "prompt_answers": [],
            "preferences": {},
            "created_at": now,
            "updated_at": now
        })

    token = await create_session(user_id)
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
    return AuthResponse(session_token=token, user=User(**user_doc))


@api_router.get("/auth/me", response_model=User)
async def me(current: User = Depends(get_current_user)):
    return current


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.replace("Bearer ", "", 1).strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# =========================
# REFERENCE DATA
# =========================

@api_router.get("/roles")
async def get_roles():
    roles = await db.roles.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return roles


@api_router.get("/industries")
async def get_industries():
    industries = await db.industries.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return industries


@api_router.get("/prompts")
async def get_prompts():
    prompts = await db.prompts.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return prompts


# =========================
# PROFILE ROUTES
# =========================

@api_router.get("/profile/me")
async def get_my_profile(current: User = Depends(get_current_user)):
    profile = await db.profiles.find_one({"user_id": current.user_id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@api_router.put("/profile/me")
async def update_my_profile(payload: ProfileUpdateRequest, current: User = Depends(get_current_user)):
    update_data = {k: v for k, v in payload.model_dump().items() if v is not None}

    # Enforce allowed cities
    if "location" in update_data and update_data["location"] not in ALLOWED_CITIES:
        raise HTTPException(
            status_code=400,
            detail=f"Reel Connection is currently only available in: {', '.join(ALLOWED_CITIES)}."
        )

    # Auto-compute age preferences = entered_age ± 5 (min floor 18)
    if "age" in update_data and update_data["age"]:
        entered_age = update_data["age"]
        prefs = update_data.get("preferences") or {}
        prefs["min_age"] = max(18, entered_age - 5)
        prefs["max_age"] = entered_age + 5
        update_data["preferences"] = prefs

    update_data["updated_at"] = datetime.now(timezone.utc)

    # Mark onboarding complete if key fields are filled
    profile = await db.profiles.find_one({"user_id": current.user_id}, {"_id": 0})
    merged = {**profile, **update_data} if profile else update_data

    required_ok = (
        merged.get("name") and merged.get("age") and merged.get("location")
        and len(merged.get("photos", []) or []) >= 3
        and len(merged.get("roles", []) or []) >= 1
    )
    if required_ok:
        update_data["onboarding_complete"] = True
        await db.users.update_one(
            {"user_id": current.user_id},
            {"$set": {"onboarding_complete": True}}
        )

    await db.profiles.update_one(
        {"user_id": current.user_id},
        {"$set": update_data},
        upsert=True
    )
    updated = await db.profiles.find_one({"user_id": current.user_id}, {"_id": 0})
    return updated


@api_router.get("/profile/{user_id}")
async def get_profile_by_id(user_id: str, current: User = Depends(get_current_user)):
    profile = await db.profiles.find_one({"user_id": user_id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


# =========================
# DISCOVERY
# =========================

@api_router.get("/discover")
async def discover(
    current: User = Depends(get_current_user),
    min_age: Optional[int] = Query(None),
    max_age: Optional[int] = Query(None),
    roles: Optional[str] = Query(None),  # csv
    industries: Optional[str] = Query(None),  # csv
    relationship_intent: Optional[str] = Query(None),
    limit: int = Query(20, le=50)
):
    # Build exclusion list
    liked_docs = await db.likes.find({"liker_id": current.user_id}, {"_id": 0, "liked_id": 1}).to_list(10000)
    liked_ids = {d["liked_id"] for d in liked_docs}

    blocked_by_me = await db.blocks.find({"blocker_id": current.user_id}, {"_id": 0, "blocked_id": 1}).to_list(10000)
    blocked_me = await db.blocks.find({"blocked_id": current.user_id}, {"_id": 0, "blocker_id": 1}).to_list(10000)
    blocked_ids = {d["blocked_id"] for d in blocked_by_me} | {d["blocker_id"] for d in blocked_me}

    exclude_ids = liked_ids | blocked_ids | {current.user_id}

    query: Dict[str, Any] = {
        "user_id": {"$nin": list(exclude_ids)},
        "onboarding_complete": True,
    }

    if min_age is not None or max_age is not None:
        age_q: Dict[str, int] = {}
        if min_age is not None:
            age_q["$gte"] = min_age
        if max_age is not None:
            age_q["$lte"] = max_age
        query["age"] = age_q

    if roles:
        role_list = [r.strip() for r in roles.split(",") if r.strip()]
        if role_list:
            query["roles"] = {"$in": role_list}

    if industries:
        ind_list = [i.strip() for i in industries.split(",") if i.strip()]
        if ind_list:
            query["industries"] = {"$in": ind_list}

    if relationship_intent:
        query["relationship_intent"] = relationship_intent

    profiles = await db.profiles.find(query, {"_id": 0}).limit(limit).to_list(limit)
    return profiles


# =========================
# LIKES & MATCHES
# =========================

@api_router.post("/likes", response_model=LikeResponse)
async def create_like(payload: LikeRequest, current: User = Depends(get_current_user)):
    if payload.liked_user_id == current.user_id:
        raise HTTPException(status_code=400, detail="Cannot like yourself")

    now = datetime.now(timezone.utc)

    # Upsert like
    await db.likes.update_one(
        {"liker_id": current.user_id, "liked_id": payload.liked_user_id},
        {"$set": {"liker_id": current.user_id, "liked_id": payload.liked_user_id, "created_at": now}},
        upsert=True
    )

    # Check mutual
    reverse = await db.likes.find_one({
        "liker_id": payload.liked_user_id,
        "liked_id": current.user_id
    }, {"_id": 0})

    if reverse:
        # Check match exists
        existing_match = await db.matches.find_one({
            "$or": [
                {"user1_id": current.user_id, "user2_id": payload.liked_user_id},
                {"user1_id": payload.liked_user_id, "user2_id": current.user_id},
            ]
        }, {"_id": 0})

        if existing_match:
            return LikeResponse(is_match=True, match_id=existing_match["match_id"])

        match_id = f"match_{uuid.uuid4().hex[:12]}"
        await db.matches.insert_one({
            "match_id": match_id,
            "user1_id": current.user_id,
            "user2_id": payload.liked_user_id,
            "matched_at": now
        })
        return LikeResponse(is_match=True, match_id=match_id)

    return LikeResponse(is_match=False)


@api_router.post("/passes")
async def create_pass(payload: LikeRequest, current: User = Depends(get_current_user)):
    # Track passes to exclude from future discovery
    await db.likes.update_one(
        {"liker_id": current.user_id, "liked_id": payload.liked_user_id},
        {"$set": {
            "liker_id": current.user_id,
            "liked_id": payload.liked_user_id,
            "is_pass": True,
            "created_at": datetime.now(timezone.utc)
        }},
        upsert=True
    )
    return {"ok": True}


@api_router.get("/matches")
async def get_matches(current: User = Depends(get_current_user)):
    matches = await db.matches.find({
        "$or": [
            {"user1_id": current.user_id},
            {"user2_id": current.user_id},
        ]
    }, {"_id": 0}).sort("matched_at", -1).to_list(500)

    result = []
    for m in matches:
        other_id = m["user2_id"] if m["user1_id"] == current.user_id else m["user1_id"]
        other = await db.profiles.find_one({"user_id": other_id}, {"_id": 0})
        if not other:
            continue

        last_msg = await db.messages.find_one(
            {"match_id": m["match_id"]},
            {"_id": 0},
            sort=[("created_at", -1)]
        )

        result.append({
            "match_id": m["match_id"],
            "matched_at": m["matched_at"],
            "other_user": {
                "user_id": other["user_id"],
                "name": other.get("name"),
                "age": other.get("age"),
                "photos": other.get("photos", []),
                "roles": other.get("roles", []),
            },
            "last_message": last_msg
        })
    return result


# =========================
# MESSAGES
# =========================

@api_router.get("/messages/{match_id}")
async def get_messages(match_id: str, current: User = Depends(get_current_user)):
    # Verify user is part of this match
    match = await db.matches.find_one({"match_id": match_id}, {"_id": 0})
    if not match or current.user_id not in [match["user1_id"], match["user2_id"]]:
        raise HTTPException(status_code=403, detail="Not a party to this match")

    messages = await db.messages.find({"match_id": match_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    return messages


@api_router.post("/messages", response_model=Message)
async def send_message(payload: MessageRequest, current: User = Depends(get_current_user)):
    match = await db.matches.find_one({"match_id": payload.match_id}, {"_id": 0})
    if not match or current.user_id not in [match["user1_id"], match["user2_id"]]:
        raise HTTPException(status_code=403, detail="Not a party to this match")

    msg_id = f"msg_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    msg_doc = {
        "id": msg_id,
        "match_id": payload.match_id,
        "sender_id": current.user_id,
        "message_text": payload.message_text,
        "created_at": now
    }
    await db.messages.insert_one(msg_doc)
    return Message(**msg_doc)


# =========================
# SAFETY
# =========================

@api_router.post("/reports")
async def report_user(payload: ReportRequest, current: User = Depends(get_current_user)):
    await db.reports.insert_one({
        "id": f"rep_{uuid.uuid4().hex[:12]}",
        "reporter_id": current.user_id,
        "reported_id": payload.reported_user_id,
        "reason": payload.reason,
        "details": payload.details,
        "created_at": datetime.now(timezone.utc)
    })
    return {"ok": True}


@api_router.post("/blocks")
async def block_user(payload: BlockRequest, current: User = Depends(get_current_user)):
    await db.blocks.update_one(
        {"blocker_id": current.user_id, "blocked_id": payload.blocked_user_id},
        {"$set": {
            "blocker_id": current.user_id,
            "blocked_id": payload.blocked_user_id,
            "created_at": datetime.now(timezone.utc)
        }},
        upsert=True
    )
    return {"ok": True}


# =========================
# HEALTH & META
# =========================

@api_router.get("/")
async def root():
    return {"service": "Reel Connection API", "status": "ok"}


@api_router.get("/cities")
async def get_cities():
    return [{"id": c.lower().replace(", ", "-").replace(" ", "-"), "name": c} for c in ALLOWED_CITIES]


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    await seed_database()
    logger.info("Reel Connection API started and seeded.")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
