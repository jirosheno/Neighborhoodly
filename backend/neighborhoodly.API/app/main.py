from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4
import os, secrets
from fastapi import FastAPI, Depends, HTTPException, Request, Response, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import create_engine, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, func, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker, Session
from passlib.context import CryptContext
from starlette.middleware.sessions import SessionMiddleware
from starlette.staticfiles import StaticFiles
ROOT = Path(__file__).resolve().parents[3]
DB = Path(os.getenv('NEIGHBORHOODLY_DB', str(ROOT / 'Database' / 'neighborhoodly.db'))).resolve()
DB.parent.mkdir(exist_ok=True)
engine = create_engine(f'sqlite:///{DB.as_posix()}', connect_args={'check_same_thread': False})
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
pwd = CryptContext(schemes=['bcrypt'], deprecated='auto')
RULE_VERSION = '1.0'

def utcnow():
    """Return a naive UTC timestamp for SQLite's timezone-naive DATETIME columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = 'users'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(200), unique=True)
    username: Mapped[str] = mapped_column(String(60), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default='resident')
    bio: Mapped[str] = mapped_column(Text, default='')
    public: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    agreed_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    avatar_url: Mapped[str] = mapped_column(String(300), default='')

class Neighborhood(Base):
    __tablename__ = 'neighborhoods'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    district: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    safety: Mapped[int] = mapped_column(Integer)
    cleanliness: Mapped[int] = mapped_column(Integer)
    transport: Mapped[int] = mapped_column(Integer)
    environment: Mapped[int] = mapped_column(Integer)
    facilities_score: Mapped[int] = mapped_column(Integer)
    community: Mapped[int] = mapped_column(Integer)

class Complaint(Base):
    __tablename__ = 'complaints'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    neighborhood_id: Mapped[int] = mapped_column(ForeignKey('neighborhoods.id'))
    category: Mapped[str] = mapped_column(String(80))
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(30), default='Submitted')
    priority: Mapped[str] = mapped_column(String(20), default='Medium')
    public_location: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class Post(Base):
    __tablename__ = 'posts'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    neighborhood_id: Mapped[int] = mapped_column(ForeignKey('neighborhoods.id'))
    category: Mapped[str] = mapped_column(String(80))
    body: Mapped[str] = mapped_column(Text)
    image_url: Mapped[str] = mapped_column(String(300), default='')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class Comment(Base):
    __tablename__ = 'comments'
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey('posts.id'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey('comments.id'), nullable=True)
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class Like(Base):
    __tablename__ = 'likes'
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey('posts.id'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))

class Notice(Base):
    __tablename__ = 'notifications'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    text: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class CommunityRulesAcceptance(Base):
    __tablename__ = 'community_rules_acceptances'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    version: Mapped[str] = mapped_column(String(20))
    accepted_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class Facility(Base):
    __tablename__ = 'facilities'
    id: Mapped[int] = mapped_column(primary_key=True)
    neighborhood_id: Mapped[int] = mapped_column(ForeignKey('neighborhoods.id'))
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(60))
    description: Mapped[str] = mapped_column(Text, default='')
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)

class AssistantConversation(Base):
    __tablename__ = 'assistant_conversations'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    title: Mapped[str] = mapped_column(String(120), default='Neighborhood question')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class AssistantMessage(Base):
    __tablename__ = 'assistant_messages'
    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey('assistant_conversations.id'))
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
Base.metadata.create_all(engine)
with engine.begin() as connection:
    for table, column in [('users', 'avatar_url'), ('posts', 'image_url')]:
        if column not in {c['name'] for c in inspect(engine).get_columns(table)}:
            connection.execute(text(f'ALTER TABLE {table} ADD COLUMN {column} VARCHAR(300) NOT NULL DEFAULT \'\''))
UPLOAD_DIR = Path(os.getenv('NEIGHBORHOODLY_UPLOADS', str(Path(__file__).resolve().parents[1] / 'uploads'))).resolve()
UPLOAD_DIR.mkdir(exist_ok=True)

def db():
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()

def seed_demo_discussion(s):
    post = s.query(Post).filter(Post.body.in_(['What small change would make your street more welcoming?', 'What small change would make your street more welcoming? (Demonstration discussion)'])).first()
    author = s.query(User).filter_by(username='resident').first()
    commenter = s.query(User).filter_by(username='resident2').first()
    replier = s.query(User).filter_by(username='resident3').first()
    if not post or not author or not commenter or not replier:
        return
    post.body = 'What small change would make your street more welcoming?'
    if not s.query(Comment).filter_by(post_id=post.id).first():
        comment = Comment(post_id=post.id, user_id=commenter.id, body='More shade and a well-lit crossing would help.')
        s.add(comment)
        s.flush()
        s.add(Comment(post_id=post.id, user_id=replier.id, parent_id=comment.id, body='A crossing near the bus stop would be useful.'))
    for comment in s.query(Comment).filter_by(post_id=post.id).all():
        comment.body = comment.body.replace(' (Demonstration comment)', '').replace(' (Demonstration reply)', '')
    notices = [
        (author.id, 'resident2 commented on your discussion.'),
        (commenter.id, 'resident3 replied to your comment.'),
    ]
    for uid, message in notices:
        if not s.query(Notice).filter_by(user_id=uid, text=message).first():
            s.add(Notice(user_id=uid, text=message))

def seed(s):
    had_neighborhoods = s.query(Neighborhood).count() > 0
    areas = [
        ('Kavaklıdere', 'Çankaya', 39.911, 32.859, [79, 68, 82, 72, 86, 77]),
        ('Bahçelievler', 'Çankaya', 39.923, 32.824, [73, 71, 78, 69, 82, 80]),
        ('Aşağı Eğlence', 'Keçiören', 39.979, 32.846, [64, 61, 67, 65, 69, 68]),
        ('Kentkoop', 'Yenimahalle', 39.962, 32.725, [76, 74, 72, 78, 75, 73]),
        ('Eryaman', 'Etimesgut', 39.967, 32.617, [74, 77, 70, 76, 78, 71]),
        ('Yıldızevler', 'Çankaya', 39.877, 32.856, [70, 66, 73, 74, 72, 75]),
        ('Etlik', 'Keçiören', 39.974, 32.827, [69, 65, 74, 67, 77, 70]),
        ('Ayvalı', 'Keçiören', 39.991, 32.819, [67, 64, 70, 69, 72, 68]),
        ('Demetevler', 'Yenimahalle', 39.966, 32.796, [66, 62, 75, 65, 74, 69]),
        ('Şentepe', 'Yenimahalle', 39.979, 32.786, [63, 61, 68, 70, 67, 65]),
        ('Bağlıca', 'Etimesgut', 39.887, 32.622, [72, 76, 66, 80, 73, 70]),
        ('Abidinpaşa', 'Mamak', 39.921, 32.899, [65, 63, 70, 67, 70, 68]),
        ('Hüseyingazi', 'Mamak', 39.965, 32.906, [62, 60, 65, 66, 64, 63]),
        ('Hacı Bayram', 'Altındağ', 39.943, 32.857, [66, 61, 73, 62, 78, 69]),
        ('Anafartalar', 'Altındağ', 39.942, 32.854, [64, 59, 79, 60, 82, 71]),
    ]
    # Replace the earlier seed-only Ulus label with the formal neighborhood
    # name while preserving its primary key and any foreign-key relationships.
    legacy_ulus = s.query(Neighborhood).filter_by(name='Ulus').first()
    if legacy_ulus and 'Published index values are illustrative' in legacy_ulus.description and not s.query(Neighborhood).filter_by(name='Anafartalar').first():
        replacement = next(row for row in areas if row[0] == 'Anafartalar')
        name, district, lat, lon, scores = replacement
        legacy_ulus.name = name
        legacy_ulus.district = district
        legacy_ulus.description = f'{name} neighborhood in {district}, Ankara. Published index values are illustrative and not official measurements.'
        legacy_ulus.lat, legacy_ulus.lon = lat, lon
        legacy_ulus.safety, legacy_ulus.cleanliness, legacy_ulus.transport = scores[:3]
        legacy_ulus.environment, legacy_ulus.facilities_score, legacy_ulus.community = scores[3:]
        s.flush()
    present_names = {name for (name,) in s.query(Neighborhood.name).all()}
    for name, district, lat, lon, scores in areas:
        if name not in present_names:
            s.add(Neighborhood(name=name, district=district,
                description=f'{name} neighborhood in {district}, Ankara. Published index values are illustrative and not official measurements.',
                lat=lat, lon=lon, safety=scores[0], cleanliness=scores[1], transport=scores[2],
                environment=scores[3], facilities_score=scores[4], community=scores[5]))
    for neighborhood in s.query(Neighborhood).all():
        if ' is a demonstration area in ' in neighborhood.description and 'Scores are illustrative project data' in neighborhood.description:
            neighborhood.description = f'{neighborhood.name} neighborhood in {neighborhood.district}, Ankara. Published index values are illustrative and not official measurements.'
    s.flush()
    seeded_post = s.query(Post).filter(Post.body.in_([
        'What small change would make your street more welcoming?',
        'What small change would make your street more welcoming? (Demonstration discussion)',
    ])).first()
    if seeded_post:
        seeded_post.body = 'What small change would make your street more welcoming?'
        for comment in s.query(Comment).filter_by(post_id=seeded_post.id).all():
            comment.body = comment.body.replace(' (Demonstration comment)', '').replace(' (Demonstration reply)', '')
    for facility in s.query(Facility).all():
        if facility.description == 'Illustrative facility listing for the project demo.':
            facility.description = 'Illustrative facility listing; check with the relevant district municipality for current services.'
    for complaint in s.query(Complaint).filter_by(description='Demonstration report for a local issue.').all():
        complaint.description = 'Illustrative report describing a local issue.'
    for notice in s.query(Notice).all():
        notice.text = notice.text.replace('commented on your demonstration discussion', 'commented on your discussion').replace('replied to your demonstration comment', 'replied to your comment')
    for user in s.query(User).all():
        if user.username in {'admin', 'supervisor', 'resident', 'resident2', 'resident3', 'resident4', 'resident5'} and user.name == f'{user.username.title()} Demo':
            user.name = user.username.title()
    if had_neighborhoods:
        if not s.query(Facility).count():
            for n in s.query(Neighborhood).all():
                for offset, (name, kind) in enumerate([('Public park', 'Park'), ('Public library', 'Library'), ('Health centre', 'Health')]):
                    s.add(Facility(neighborhood_id=n.id, name=f'{n.name} {name}', kind=kind, description='Illustrative facility listing; check with the relevant district municipality for current services.', lat=n.lat + offset * 0.001, lon=n.lon - offset * 0.001))
            s.commit()
        for existing_user in s.query(User).all():
            if not s.query(CommunityRulesAcceptance).filter_by(user_id=existing_user.id).first():
                s.add(CommunityRulesAcceptance(user_id=existing_user.id, version=RULE_VERSION, accepted_at=existing_user.agreed_at))
        seed_demo_discussion(s)
        s.commit()
        return
    ns = []
    for name, d, lat, lon, scores in areas:
        n = s.query(Neighborhood).filter_by(name=name).first()
        if n is None:
            n = Neighborhood(name=name, district=d, description=f'{name} neighborhood in {d}, Ankara. Published index values are illustrative and not official measurements.', lat=lat, lon=lon, safety=scores[0], cleanliness=scores[1], transport=scores[2], environment=scores[3], facilities_score=scores[4], community=scores[5])
            s.add(n)
        s.add(n)
        ns.append(n)
    s.flush()
    facility_rows = [('Public park', 'Park'), ('Public library', 'Library'), ('Health centre', 'Health'), ('Transit stop', 'Transit')]
    for index, n in enumerate(ns):
        for offset, (name, kind) in enumerate(facility_rows[:2 + index % 3]):
            s.add(Facility(neighborhood_id=n.id, name=f'{n.name} {name}', kind=kind, description='Illustrative facility listing; check with the relevant district municipality for current services.', lat=n.lat + offset * 0.001, lon=n.lon - offset * 0.001))
    demo_accounts = [('admin', 'admin', 'admin@example.com'), ('supervisor', 'supervisor', 'supervisor@example.com')] + [(name, f'{name}@example.com') for name in ['resident', 'resident2', 'resident3', 'resident4', 'resident5']]
    for role, username, email in [('admin', 'admin', 'admin@example.com'), ('supervisor', 'supervisor', 'supervisor@example.com')] + [('resident', username, email) for username, email in demo_accounts[2:]]:
        if not s.query(User).filter_by(username=username).first():
            s.add(User(name=username.title(), email=email, username=username, password_hash=pwd.hash('NeighborhoodlyDemo1!'), role=role, public=role == 'resident'))
    s.flush()
    for demo_user in s.query(User).all():
        if not s.query(CommunityRulesAcceptance).filter_by(user_id=demo_user.id).first():
            s.add(CommunityRulesAcceptance(user_id=demo_user.id, version=RULE_VERSION, accepted_at=demo_user.agreed_at))
    u = s.query(User).filter_by(username='resident').first()
    for i, (cat, title) in enumerate([('Street lighting', 'Lamp needs repair'), ('Waste and cleanliness', 'Overflowing bins'), ('Road maintenance', 'Pavement damage'), ('Public transportation', 'Bus stop access')]):
        s.add(Complaint(user_id=u.id, neighborhood_id=ns[i].id, category=cat, title=title, description='Illustrative report describing a local issue.', lat=ns[i].lat + 0.001, lon=ns[i].lon + 0.001, status=['Submitted', 'In Progress', 'Resolved', 'Submitted'][i], public_location=True))
        s.add(Post(user_id=u.id, neighborhood_id=ns[0].id, category='General', body='What small change would make your street more welcoming?'))
    s.flush()
    seed_demo_discussion(s)
    s.commit()
with SessionLocal() as s:
    seed(s)

app = FastAPI(title='Neighborhoodly API', version='1.0.0', description='Ankara neighborhood information platform. Seeded records are illustrative.')
app.add_middleware(SessionMiddleware, secret_key=os.getenv('SESSION_SECRET', secrets.token_hex(32)), same_site='lax', https_only=False)
app.add_middleware(CORSMiddleware, allow_origins=['http://127.0.0.1:5500', 'http://localhost:5500', 'http://127.0.0.1:8000', 'http://localhost:8000'], allow_origin_regex=r'^https?://(localhost|127\.0\.0\.1)(:\d+)?$', allow_credentials=True, allow_methods=['*'], allow_headers=['*'])
app.mount('/uploads', StaticFiles(directory=UPLOAD_DIR), name='uploads')

def nd(n):
    vals = [n.safety, n.cleanliness, n.transport, n.environment, n.facilities_score, n.community]
    return {'id': n.id, 'name': n.name, 'district': n.district, 'description': n.description, 'lat': n.lat, 'lon': n.lon, 'scores': dict(zip(['safety', 'cleanliness', 'transportation', 'environment', 'facilities', 'community'], vals)), 'overall': round(sum((x * w for x, w in zip(vals, [0.25, 0.15, 0.15, 0.15, 0.15, 0.15]))), 1)}

def check_csrf(request: Request):
    expected = request.session.get('csrf_token')
    supplied = request.headers.get('x-csrf-token', '')
    if not expected or not secrets.compare_digest(expected, supplied):
        raise HTTPException(403, 'CSRF token missing or invalid. Reload the page and try again.')

    
class Register(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    username: str = Field(min_length=3, max_length=60)
    password: str = Field(min_length=10)
    agree: bool
    # @field_validator('image_url')
    # @classmethod
   

class Login(BaseModel):
    username: str
    password: str

class ComplaintIn(BaseModel):
    neighborhood_id: int = Field(gt=0)
    category: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=5, max_length=3000)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)

    @field_validator('category')
    @classmethod
    def allowed_category(cls, value):
        allowed = {'Street lighting', 'Waste and cleanliness', 'Noise', 'Road maintenance', 'Public transportation', 'Traffic and parking', 'Safety', 'Green spaces', 'Public infrastructure', 'Other'}
        if value not in allowed:
            raise ValueError('Choose one of the listed complaint categories.')
        return value

class PostIn(BaseModel):
    neighborhood_id: int = Field(gt=0)
    category: str = Field(default='General', min_length=2, max_length=80)
    body: str = Field(min_length=1, max_length=2000)
    image_url: str | None = None

    @field_validator('image_url')
    @classmethod
    def validate_image_url(cls, value):
        if value and not value.startswith('/uploads/'):
            raise ValueError('Post images must use the local upload endpoint.')
        return value

class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)
    parent_id: int | None = Field(default=None, gt=0)

class AssistantIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    conversation_id: int | None = Field(default=None, gt=0)
    language: str = Field(default='en', pattern='^(en|tr)$')

class AssistantIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    conversation_id: int | None = Field(default=None, gt=0)
    language: str = Field(default='en', pattern='^(en|tr)$')

class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    bio: str = Field(default='', max_length=500)
    public: bool = False

def current(request: Request, s: Session):
    uid = request.session.get('uid')
    u = s.get(User, uid) if uid else None
    if not u or not u.active:
        raise HTTPException(401, 'Please sign in.')
    return u

def role(request, s, *roles):
    u = current(request, s)
    if u.role not in roles:
        raise HTTPException(403, 'Your account cannot perform this action.')
    return u

@app.get('/api/health')
def health():
    return {'ok': True, 'database': DB.name}

@app.get('/api/auth/csrf')
def csrf_token(request: Request):
    token = request.session.get('csrf_token') or secrets.token_urlsafe(32)
    request.session['csrf_token'] = token
    return {'csrf_token': token}

@app.post('/api/auth/register')
def register(data: Register, s: Session=Depends(db), csrf=Depends(check_csrf)):
    if not data.agree:
        raise HTTPException(400, 'Community Rules agreement is required.')
    if s.query(User).filter((User.email == data.email) | (User.username == data.username)).first():
        raise HTTPException(409, 'Email or username already exists.')
    u = User(name=data.name, email=data.email, username=data.username, password_hash=pwd.hash(data.password), role='resident', agreed_at=utcnow())
    s.add(u)
    s.commit()
    s.add(CommunityRulesAcceptance(user_id=u.id, version=RULE_VERSION))
    s.commit()
    return {'id': u.id, 'username': u.username, 'role': u.role}

@app.post('/api/auth/login')
def login(data: Login, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = s.query(User).filter((User.username == data.username) | (User.email == data.username)).first()
    if not u or not u.active or (not pwd.verify(data.password, u.password_hash)):
        raise HTTPException(401, 'Username or password is incorrect.')
    request.session['uid'] = u.id
    return {'id': u.id, 'name': u.name, 'username': u.username, 'role': u.role}

@app.post('/api/auth/logout')
def logout(request: Request, csrf=Depends(check_csrf)):
    request.session.clear()
    return {'ok': True}

@app.get('/api/auth/me')
def me(request: Request, s: Session=Depends(db)):
    u = current(request, s)
    return {'id': u.id, 'name': u.name, 'username': u.username, 'role': u.role, 'bio': u.bio, 'public': u.public, 'avatar_url': u.avatar_url}

@app.post('/api/uploads')
async def upload_image(request: Request, file: UploadFile=File(...), kind: str='post', s: Session=Depends(db), csrf=Depends(check_csrf)):
    user = current(request, s)
    if kind not in ('post', 'avatar'):
        raise HTTPException(400, 'Upload kind must be post or avatar.')
    content = await file.read(2 * 1024 * 1024 + 1)
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(413, 'Images must be 2 MB or smaller.')
    try:
        from io import BytesIO
        from PIL import Image
        image = Image.open(BytesIO(content))
        if image.format not in ('PNG', 'JPEG', 'WEBP') or image.width > 4096 or image.height > 4096:
            raise ValueError('Unsupported image or dimensions.')
        image.load()
        safe = image.convert('RGB')
        filename = f'{uuid4().hex}.jpg'
        safe.save(UPLOAD_DIR / filename, format='JPEG', quality=88, optimize=True)
    except Exception as exc:
        raise HTTPException(400, 'Upload a valid PNG, JPEG or WebP image up to 4096 × 4096 pixels.') from exc
    url = f'/uploads/{filename}'
    if kind == 'avatar':
        u = s.get(User, user.id)
        u.avatar_url = url
        s.commit()
    return {'url': url}

@app.patch('/api/profile')
def update_profile(data: ProfileUpdate, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    u.name, u.bio, u.public = data.name.strip(), data.bio.strip(), data.public
    s.commit()
    return {'id': u.id, 'name': u.name, 'username': u.username, 'bio': u.bio, 'public': u.public, 'avatar_url': u.avatar_url}

@app.get('/api/profile/activity')
def profile_activity(request: Request, s: Session=Depends(db)):
    u = current(request, s)
    posts = s.query(Post).filter_by(user_id=u.id).order_by(Post.created_at.desc()).all()
    comments = s.query(Comment).filter_by(user_id=u.id).order_by(Comment.created_at.desc()).all()
    reports = s.query(Complaint).filter_by(user_id=u.id).order_by(Complaint.created_at.desc()).all()
    return {'posts': [{'id': p.id, 'body': p.body, 'category': p.category, 'created_at': p.created_at.isoformat()} for p in posts], 'comments': [{'id': c.id, 'post_id': c.post_id, 'body': c.body, 'created_at': c.created_at.isoformat()} for c in comments], 'complaints': [complaint_json(c, s) for c in reports]}

@app.get('/api/users/{username}')
def public_profile(username: str, s: Session=Depends(db)):
    u = s.query(User).filter_by(username=username, active=True).first()
    if not u or not u.public:
        raise HTTPException(404, 'Public profile not found.')
    return {'name': u.name, 'username': u.username, 'bio': u.bio, 'avatar_url': u.avatar_url}


@app.get('/api/neighborhoods')
def neighborhoods(q: str | None=None, district: str | None=None, min_score: float | None=None, s: Session=Depends(db)):
    rows = s.query(Neighborhood).all()
    results = [nd(n) for n in rows]
    if q:
        results = [n for n in results if q.casefold() in (n['name'] + ' ' + n['district']).casefold()]

    if district:
        results = [n for n in results if n['district'].casefold() == district.casefold()]
    if min_score is not None:
        results = [n for n in results if n['overall'] >= min_score]
    return results

@app.get('/api/neighborhoods/{nid}')
def neighborhood_detail(nid: int, s: Session=Depends(db)):
    n = s.get(Neighborhood, nid)
    if not n:
        raise HTTPException(404, 'Neighborhood not found.')
    result = nd(n)
    result['facilities'] = [{'id': f.id, 'name': f.name, 'kind': f.kind, 'description': f.description, 'lat': f.lat, 'lon': f.lon} for f in s.query(Facility).filter_by(neighborhood_id=nid).all()]
    result['recent_reports'] = [{'category': c.category, 'status': c.status, 'created_at': c.created_at.isoformat()} for c in s.query(Complaint).filter_by(neighborhood_id=nid, public_location=True).order_by(Complaint.created_at.desc()).limit(5)]
    result['discussions'] = [{'category': p.category, 'body': p.body, 'created_at': p.created_at.isoformat()} for p in s.query(Post).filter_by(neighborhood_id=nid).order_by(Post.created_at.desc()).limit(5)]
    return result

@app.get('/api/facilities')
def facilities(neighborhood_id: int | None=None, kind: str | None=None, s: Session=Depends(db)):
    query = s.query(Facility)
    if neighborhood_id is not None:
        query = query.filter_by(neighborhood_id=neighborhood_id)
    if kind:
        query = query.filter(Facility.kind.ilike(f'%{kind}%'))
    return [{'id': f.id, 'name': f.name, 'kind': f.kind, 'description': f.description, 'neighborhood_id': f.neighborhood_id, 'neighborhood': s.get(Neighborhood, f.neighborhood_id).name, 'lat': f.lat, 'lon': f.lon} for f in query.all()]


@app.get('/api/stats')
def stats(s: Session=Depends(db)):
    return {'neighborhoods': s.query(Neighborhood).count(), 'residents': s.query(User).filter_by(role='resident', active=True).count(), 'complaints': s.query(Complaint).count(), 'resolved': s.query(Complaint).filter_by(status='Resolved').count(), 'average_score': round(sum((nd(n)['overall'] for n in s.query(Neighborhood).all())) / max(s.query(Neighborhood).count(), 1), 1)}
@app.get('/api/map/reports')
def map_reports(s: Session=Depends(db)):
    return [{'lat': c.lat, 'lon': c.lon, 'category': c.category, 'neighborhood': s.get(Neighborhood, c.neighborhood_id).name} for c in s.query(Complaint).filter_by(public_location=True).all()]

@app.get('/api/map/heatmap')
def map_heatmap(source: str='reports', category: str|None=None, s: Session=Depends(db)):
    """Return only geocoded records eligible for the public, illustrative map layer."""
    if source == 'reports':
        rows = s.query(Complaint).filter_by(public_location=True).all()
        return [{'lat': c.lat, 'lon': c.lon, 'category': c.category, 'id': c.id} for c in rows if (not category or c.category == category) and c.lat is not None and c.lon is not None]
    if source == 'facilities':
        rows = s.query(Facility).all()
        return [{'lat': f.lat, 'lon': f.lon, 'category': f.kind, 'id': f.id} for f in rows if (not category or f.kind == category) and f.lat is not None and f.lon is not None]
    raise HTTPException(400, 'Map source must be reports or facilities.')

@app.get('/api/complaints')
def complaints(request: Request, s: Session=Depends(db)):
    rows = s.query(Complaint).order_by(Complaint.created_at.desc()).all()
    uid = request.session.get('uid')
    u = s.get(User, uid) if uid else None
    if not u:
        return []
    if u.role not in ('admin', 'supervisor'):
        rows = [c for c in rows if c.user_id == u.id]
    return [complaint_json(c, s) for c in rows]

def complaint_json(c, s):
    return {'id': c.id, 'neighborhood': s.get(Neighborhood, c.neighborhood_id).name, 'neighborhood_id': c.neighborhood_id, 'category': c.category, 'title': c.title, 'description': c.description, 'lat': c.lat, 'lon': c.lon, 'status': c.status, 'priority': c.priority, 'created_at': c.created_at.isoformat()}

@app.post('/api/complaints')
def create_complaint(data: ComplaintIn, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    if not s.get(Neighborhood, data.neighborhood_id):
        raise HTTPException(404, 'Neighborhood not found.')
    c = Complaint(user_id=u.id, **data.model_dump())
    unresolved = s.query(Complaint).filter(Complaint.neighborhood_id == data.neighborhood_id, Complaint.status.notin_(['Resolved', 'Rejected'])).count()
    c.priority = 'Critical' if unresolved >= 10 else 'High' if unresolved >= 5 else 'Medium'
    s.add(c)
    s.commit()
    return complaint_json(c, s)

@app.patch('/api/admin/complaints/{cid}')
def update_complaint(cid: int, data: dict, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    role(request, s, 'admin', 'supervisor')
    if not data or set(data) - {'status', 'priority'}:
        raise HTTPException(422, 'Provide a status or priority update.')
    if ('status' in data and data['status'] not in ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected']) or ('priority' in data and data['priority'] not in ['Low', 'Medium', 'High', 'Critical']):
        raise HTTPException(422, 'Choose a valid complaint status and priority.')
    c = s.get(Complaint, cid)
    if not c:
        raise HTTPException(404, 'Complaint not found.')
    old_status = c.status
    if 'status' in data and data['status'] in ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected']:
        c.status = data['status']
    if 'priority' in data and data['priority'] in ['Low', 'Medium', 'High', 'Critical']:
        c.priority = data['priority']
    if c.status != old_status:
        s.add(Notice(user_id=c.user_id, text=f'Your report “{c.title}” status changed to {c.status}.'))
    s.commit()
    return complaint_json(c, s)

def post_json(p: Post, s: Session):
    neighborhood = s.get(Neighborhood, p.neighborhood_id)
    author = s.get(User, p.user_id)
    return {'id': p.id, 'author': author.username, 'neighborhood': neighborhood.name, 'district': neighborhood.district, 'neighborhood_id': p.neighborhood_id, 'category': p.category, 'body': p.body, 'image_url': p.image_url, 'created_at': p.created_at.isoformat(), 'comments': [{'id': c.id, 'author': s.get(User, c.user_id).username, 'body': c.body, 'parent_id': c.parent_id} for c in s.query(Comment).filter_by(post_id=p.id).order_by(Comment.created_at).all()], 'likes': s.query(Like).filter_by(post_id=p.id).count()}


@app.get('/api/community/posts')
def posts(q: str | None=None, neighborhood_id: int | None=None, district: str | None=None, category: str | None=None, s: Session=Depends(db)):
    query = s.query(Post).join(Neighborhood, Neighborhood.id == Post.neighborhood_id).join(User, User.id == Post.user_id).order_by(Post.created_at.desc())
    if neighborhood_id is not None:
        query = query.filter(Post.neighborhood_id == neighborhood_id)
    if district:
        query = query.filter(Neighborhood.district.ilike(district))
    if category:
        query = query.filter(Post.category.ilike(category))
    if q:
        query = query.filter(Post.body.ilike(f'%{q}%'))
    rows = query.all()
    return [post_json(p, s) for p in rows]

@app.get('/api/community/posts/{pid}')
def post_detail(pid: int, s: Session=Depends(db)):
    post = s.get(Post, pid)
    if not post:
        raise HTTPException(404, 'Post not found.')
    return post_json(post, s)

@app.post('/api/community/posts')
def create_post(data: PostIn, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    if not s.get(Neighborhood, data.neighborhood_id):
        raise HTTPException(404, 'Neighborhood not found.')
    p = Post(user_id=u.id, image_url=data.image_url or '', **data.model_dump(exclude={'image_url'}))
    s.add(p)
    s.commit()
    return {'id': p.id}

@app.post('/api/community/posts/{pid}/comments')
def comment(pid: int, data: CommentIn, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    p = s.get(Post, pid)
    if not p:
        raise HTTPException(404, 'Post not found.')
    c = Comment(post_id=pid, user_id=u.id, **data.model_dump())
    s.add(c)
    if p.user_id != u.id:
        s.add(Notice(user_id=p.user_id, text=f'{u.username} commented on your discussion.'))
    if data.parent_id:
        parent = s.get(Comment, data.parent_id)
        if not parent or parent.post_id != pid:
            raise HTTPException(400, 'Reply must reference a comment on this post.')
        if parent.user_id != u.id:
            s.add(Notice(user_id=parent.user_id, text=f'{u.username} replied to your comment.'))
    s.commit()
    return {'id': c.id}

@app.post('/api/community/posts/{pid}/like')
def like(pid: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    if not s.get(Post, pid):
        raise HTTPException(404, 'Post not found.')
    existing = s.query(Like).filter_by(post_id=pid, user_id=u.id).first()
    liked = existing is None
    if existing:
        s.delete(existing)
    else:
        s.add(Like(post_id=pid, user_id=u.id))
    s.commit()
    return {'liked': liked}

@app.get('/api/notifications')
def notifications(request: Request, language: str='en', s: Session=Depends(db)):
    if language not in ('en', 'tr'):
        raise HTTPException(400, 'Language must be en or tr.')
    u = current(request, s)
    rows = s.query(Notice).filter_by(user_id=u.id).order_by(Notice.created_at.desc()).limit(20).all()
    return [{'id': n.id, 'text': notification_text_tr(n.text) if language == 'tr' else n.text, 'read': n.read, 'target': 'community' if ('commented' in n.text or 'replied' in n.text) else 'complaints'} for n in rows]

@app.post('/api/notifications/{notice_id}/read')
def read_notification(notice_id: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    notice = s.query(Notice).filter_by(id=notice_id, user_id=u.id).first()
    if not notice:
        raise HTTPException(404, 'Notification not found.')
    notice.read = True
    s.commit()
    return {'ok': True}

@app.post('/api/notifications/read')
def read_notifications(request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    s.query(Notice).filter_by(user_id=u.id, read=False).update({'read': True})
    s.commit()
    return {'ok': True}

@app.get('/api/assistant/conversations')
def conversations(request: Request, s: Session=Depends(db)):
    u = current(request, s)
    rows = s.query(AssistantConversation).filter_by(user_id=u.id).order_by(AssistantConversation.updated_at.desc()).all()
    return [{'id': c.id, 'title': c.title, 'updated_at': c.updated_at.isoformat()} for c in rows]

@app.post('/api/assistant/conversations')
def new_conversation(request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    c = AssistantConversation(user_id=u.id)
    s.add(c)
    s.commit()
    return {'id': c.id, 'title': c.title}

@app.get('/api/assistant/conversations/{cid}')
def conversation_detail(cid: int, request: Request, language: str='en', s: Session=Depends(db)):
    if language not in ('en', 'tr'):
        raise HTTPException(400, 'Language must be en or tr.')
    u = current(request, s)
    c = s.query(AssistantConversation).filter_by(id=cid, user_id=u.id).first()
    if not c:
        raise HTTPException(404, 'Conversation not found.')
    messages = s.query(AssistantMessage).filter_by(conversation_id=cid).order_by(AssistantMessage.created_at).all()
    return {'id': c.id, 'title': c.title, 'messages': [{'role': m.role, 'content': assistant_answer_tr(m.content) if language == 'tr' and m.role == 'assistant' else m.content, 'created_at': m.created_at.isoformat()} for m in messages]}

@app.delete('/api/assistant/conversations/{cid}')
def delete_conversation(cid: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    c = s.query(AssistantConversation).filter_by(id=cid, user_id=u.id).first()
    if not c:
        raise HTTPException(404, 'Conversation not found.')
    s.query(AssistantMessage).filter_by(conversation_id=cid).delete()
    s.delete(c)
    s.commit()
    return {'ok': True}

@app.get('/api/admin/summary')
def admin_summary(request: Request, s: Session=Depends(db)):
    role(request, s, 'admin', 'supervisor')
    rows = s.query(Complaint).all()
    categories = {}
    for complaint in rows:
        categories[complaint.category] = categories.get(complaint.category, 0) + 1
    return {'total': len(rows), 'pending': sum(c.status in ('Submitted', 'Under Review') for c in rows), 'progress': sum(c.status == 'In Progress' for c in rows), 'resolved': sum(c.status == 'Resolved' for c in rows), 'categories': categories, 'complaints': [complaint_json(c, s) for c in sorted(rows, key=lambda c: c.created_at, reverse=True)]}

@app.get('/api/admin/users')
def admin_users(request: Request, s: Session=Depends(db)):
    role(request, s, 'admin')
    return [{'id': u.id, 'name': u.name, 'username': u.username, 'email': u.email, 'role': u.role, 'active': u.active} for u in s.query(User).order_by(User.id).all()]

@app.patch('/api/admin/users/{uid}/block')
def block_user(uid: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    actor = role(request, s, 'admin')
    u = s.get(User, uid)
    if not u:
        raise HTTPException(404, 'User not found.')
    if u.id == actor.id:
        raise HTTPException(400, 'You cannot deactivate your own account.')
    u.active = False
    s.commit()
    return {'id': u.id, 'active': False}

@app.patch('/api/admin/users/{uid}/unblock')
def unblock_user(uid: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    role(request, s, 'admin')
    u = s.get(User, uid)
    if not u:
        raise HTTPException(404, 'User not found.')
    u.active = True
    s.commit()
    return {'id': u.id, 'active': True}

@app.delete('/api/admin/posts/{pid}')
def delete_post(pid: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    role(request, s, 'admin')
    p = s.get(Post, pid)
    if not p:
        raise HTTPException(404, 'Post not found.')
    for c in s.query(Comment).filter_by(post_id=pid).order_by(Comment.id.desc()).all():
        s.delete(c)
    s.query(Like).filter_by(post_id=pid).delete()
    s.delete(p)
    s.commit()
    return {'ok': True}

@app.delete('/api/admin/comments/{comment_id}')
def delete_comment(comment_id: int, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    role(request, s, 'admin')
    target = s.get(Comment, comment_id)
    if not target:
        raise HTTPException(404, 'Comment not found.')
    comments = s.query(Comment).filter_by(post_id=target.post_id).all()
    delete_ids = {target.id}
    changed = True
    while changed:
        changed = False
        for c in comments:
            if c.parent_id in delete_ids and c.id not in delete_ids:
                delete_ids.add(c.id)
                changed = True
    for c in sorted((c for c in comments if c.id in delete_ids), key=lambda c: c.id, reverse=True):
        s.delete(c)
    s.commit()
    return {'ok': True}

@app.post('/api/assistant')
def assistant(data: AssistantIn, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    question = data.question.strip()
    q = question.casefold()
    ns = s.query(Neighborhood).all()
    cs = s.query(Complaint).all()
    answer = answer_question(q, ns, cs, s)
    answer += '\n\nSeeded platform records and index values are illustrative, not official measurements.'
    if data.language == 'tr':
        answer = assistant_answer_tr(answer)
    uid = request.session.get('uid')
    user = s.get(User, uid) if uid else None
    conversation = None
    if user and user.active:
        if data.conversation_id:
            conversation = s.query(AssistantConversation).filter_by(id=data.conversation_id, user_id=user.id).first()
            if not conversation:
                raise HTTPException(404, 'Conversation not found.')
        else:
            conversation = AssistantConversation(user_id=user.id, title=question[:120])
            s.add(conversation)
            s.flush()
        s.add(AssistantMessage(conversation_id=conversation.id, role='user', content=question))
        s.add(AssistantMessage(conversation_id=conversation.id, role='assistant', content=answer))
        conversation.updated_at = utcnow()
        if conversation.title == 'Neighborhood question':
            conversation.title = question[:120]
        s.commit()
    return {'answer': answer, 'conversation_id': conversation.id if conversation else None}

def assistant_answer_tr(answer: str) -> str:
    """Translate assistant presentation strings while leaving rule matching/data untouched."""
    import re
    patterns = [
        (r'No category currently meets the recurring issue rule of five reports in one neighborhood within seven days\.',
            'Son yedi gün içinde bir mahallede beş bildirim eşiğini karşılayan yinelenen kategori yok.'),
        (r'(.+) has (\d+) reports in (.+) in the last seven days, meeting the recurring issue threshold\.',
            r'Son yedi günde \1 için \3 kategorisinde \2 bildirim var; yinelenen sorun eşiği karşılanıyor.'),
        (r'There is not enough dated complaint history in both comparison periods to identify a reliable increase\.',
            'Güvenilir bir artışı belirlemek için iki karşılaştırma döneminde yeterli tarihli bildirim verisi yok.'),
        (r'Alert: (.+) rose by (\d+) reports, meeting the platform signal rule of at least three additional reports and a 50% increase\.',
            r'Uyarı: \1 bildirimleri \2 arttı; en az üç ek bildirim ve yüzde 50 artış ölçütü karşılandı.'),
        (r'No category meets the significant increase rule \(at least three more reports and a 50% rise\)\. The largest change is (.+) at ([+-]?\d+)\.',
            r'Hiçbir kategori belirgin artış ölçütünü (en az üç ek bildirim ve yüzde 50 artış) karşılamıyor. En büyük değişim \1 kategorisinde: \2.'),
        (r'There are no unresolved reports in the current dataset\.',
            'Mevcut veri kümesinde sonuçlanmamış bildirim yok.'),
        (r'(.+) currently has the most unresolved reports: (\d+)\.',
            r'Sonuçlanmamış bildirim sayısı şu anda en yüksek olan mahalle \1: \2 bildirim.'),
        (r'Facility information is not available in the current dataset\.',
            'Mevcut veri kümesinde tesis bilgisi bulunmuyor.'),
        (r'Current illustrative facility listings include (.+)\. Verify service availability with the relevant district municipality\.',
            r'Mevcut temsili tesis kayıtları şunları içeriyor: \1. Hizmet durumunu ilgili ilçe belediyesinden doğrulayın.'),
        (r'I could not match that service to the current facility listings\.',
            'Bu hizmeti mevcut tesis kayıtlarıyla eşleştiremedim.'),
        (r'Investigation candidates from the illustrative index: (.+)\.',
            r'Temsilî endekse göre incelenebilecek alanlar: \1.'),
        (r'Consider validating improvement opportunities for (.+) in (.+), the lowest illustrative dimension \((\d+)/100\)\. This is a starting point for investigation, not a verified assessment\.',
            r'En düşük temsilî boyut olan \2 bölgesindeki \1 için iyileştirme seçeneklerini doğrulamayı değerlendirin (\3/100). Bu, doğrulanmış bir değerlendirme değil, inceleme başlangıç noktasıdır.'),
        (r'No dimension is below 50 in the current illustrative index, so the score rule does not flag an investigation candidate\.',
            'Mevcut temsilî endekste 50 puanın altında boyut yok; bu nedenle puan kuralı inceleme adayı göstermiyor.'),
        (r'(.+) scores (\d+(?:\.\d+)?) and (.+) scores (\d+(?:\.\d+)?) for (.+) in the current illustrative index\.',
            r'Mevcut temsilî endekste \1 için \5 puanı \2, \3 için \5 puanı \4.'),
        (r'(.+) \((.+)\) has the (lowest|highest) (.+) score in the current illustrative index: (\d+(?:\.\d+)?)/100\.',
            lambda m: f'Mevcut temsilî endekste {m.group(4)} puanı en {"düşük" if m.group(3) == "lowest" else "yüksek"} olan yer {m.group(1)} ({m.group(2)}): {m.group(5)}/100.'),
        (r'There are no complaint records to summarize yet\.',
            'Özetlenecek bildirim kaydı henüz yok.'),
        (r'The most recorded category is (.+) \((\d+) report\(s\)\)\. The seeded records are illustrative, not official reports\.',
            r'En çok kaydedilen kategori \1 (\2 bildirim). Tohumlanmış kayıtlar resmî değil, temsilîdir.'),
        (r'Neighborhoodly currently covers (.+)\. Scores and reports are illustrative\.',
            r'Neighborhoodly şu mahalleleri kapsıyor: \1. Puanlar ve bildirimler temsilîdir.'),
        (r"I'm designed to help with Neighborhoodly, including neighborhoods, local services, complaints, community discussions, and area insights\. I can't assist with unrelated topics\.",
            'Mahalleler, yerel hizmetler, bildirimler, topluluk sohbetleri ve bölge içgörüleri konusunda Neighborhoodly ile ilgili yardım sunabilirim. İlgisiz konularda yardımcı olamıyorum.'),
        (r'Seeded platform records and index values are illustrative, not official measurements\.',
            'Platformdaki örnek kayıtlar ve endeks değerleri temsilidir; resmî ölçüm değildir.'),
    ]
    for pattern, replacement in patterns:
        answer = re.sub(pattern, replacement, answer)
    # Translate remaining stable prose fragments without changing proper names or user text.
    return answer.replace('Neighborhood index values are illustrative.', 'Mahalle endeks değerleri temsilidir.')

def notification_text_tr(message: str) -> str:
    import re
    match = re.fullmatch(r'(.+) commented on your discussion\.', message)
    if match:
        return f'{match.group(1)} mahalle sohbetinize yorum yaptı.'
    match = re.fullmatch(r'(.+) replied to your comment\.', message)
    if match:
        return f'{match.group(1)} yorumunuza yanıt verdi.'
    match = re.fullmatch(r'Your report “(.+)” status changed to (.+)\.', message)
    if match:
        status = {'Submitted':'Gönderildi', 'Under Review':'İnceleniyor', 'In Progress':'İşlemde', 'Resolved':'Çözüldü', 'Rejected':'Reddedildi'}.get(match.group(2), match.group(2))
        return f'“{match.group(1)}” bildiriminizin durumu {status} olarak güncellendi.'
    return message

def answer_question(q: str, ns: list[Neighborhood], cs: list[Complaint], s: Session) -> str:
    dimensions = {'safety': 'safety', 'cleanliness': 'cleanliness', 'transport': 'transportation', 'environment': 'environment', 'facility': 'facilities', 'community': 'community satisfaction'}
    if any(word in q for word in ['recurring', 'repeat', 'repeated']):
        cutoff = utcnow() - timedelta(days=7)
        counts = {}
        for c in cs:
            if c.created_at >= cutoff:
                key = (c.neighborhood_id, c.category)
                counts[key] = counts.get(key, 0) + 1
        recurring = [(s.get(Neighborhood, nid), cat, count) for (nid, cat), count in counts.items() if count >= 5]
        if not recurring:
            return 'No category currently meets the recurring issue rule of five reports in one neighborhood within seven days.'
        area, category, count = max(recurring, key=lambda row: row[2])
        return f'{area.name} has {count} reports in {category} in the last seven days, meeting the recurring issue threshold.'
    if any(word in q for word in ['trend', 'increasing', 'increase', 'alert']):
        now = utcnow()
        recent = [c for c in cs if c.created_at >= now - timedelta(days=7)]
        previous = [c for c in cs if now - timedelta(days=14) <= c.created_at < now - timedelta(days=7)]
        if not recent or not previous:
            return 'There is not enough dated complaint history in both comparison periods to identify a reliable increase.'
        current_counts, previous_counts = {}, {}
        for c in recent:
            current_counts[c.category] = current_counts.get(c.category, 0) + 1
        for c in previous:
            previous_counts[c.category] = previous_counts.get(c.category, 0) + 1
        category = max(current_counts, key=lambda key: current_counts[key] - previous_counts.get(key, 0))
        delta = current_counts[category] - previous_counts.get(category, 0)
        previous_count = previous_counts.get(category, 0)
        if delta >= 3 and current_counts[category] >= max(1, previous_count) * 1.5:
            return f'Alert: {category} rose by {delta} reports, meeting the platform signal rule of at least three additional reports and a 50% increase.'
        return f'No category meets the significant increase rule (at least three more reports and a 50% rise). The largest change is {category} at {delta:+d}.'
    if 'unresolved' in q or 'pending' in q:
        unresolved = [c for c in cs if c.status not in ('Resolved', 'Rejected')]
        if not unresolved:
            return 'There are no unresolved reports in the current dataset.'
        counts = {}
        for c in unresolved:
            counts[c.neighborhood_id] = counts.get(c.neighborhood_id, 0) + 1
        nid, count = max(counts.items(), key=lambda row: row[1])
        area = s.get(Neighborhood, nid)
        return f'{area.name} currently has the most unresolved reports: {count}.'
    if 'facility' in q or 'facilities' in q or 'park' in q or 'library' in q or 'service' in q:
        facilities = s.query(Facility).all()
        if not facilities:
            return 'Facility information is not available in the current dataset.'
        names = [n.name for n in ns if any(f.neighborhood_id == n.id and (not any(x in q for x in ['park', 'library']) or any(x in f.kind.casefold() for x in q.split())) for f in facilities)]
        if names:
            return 'Current illustrative facility listings include ' + ', '.join(names) + '. Verify service availability with the relevant district municipality.'
        return 'I could not match that service to the current facility listings.'
    if any(word in q for word in ['recommend', 'investigate', 'improve', 'improvement', 'need attention']) or any((d in q and ('low' in q or 'below 50' in q)) for d in dimensions):
        low = []
        weakest = []
        for n in ns:
            for attr, label in [('safety', 'safety'), ('cleanliness', 'cleanliness'), ('transport', 'transportation'), ('environment', 'environment'), ('facilities_score', 'facilities'), ('community', 'community satisfaction')]:
                value = getattr(n, attr)
                if value < 50:
                    low.append(f'{n.name}: {label} ({value})')
                weakest.append((value, n.name, label))
        if low:
            return 'Investigation candidates from the illustrative index: ' + '; '.join(low) + '.'
        if any(word in q for word in ['improve', 'improvement', 'recommend']):
            value, area, label = min(weakest)
            return f'Consider validating improvement opportunities for {label} in {area}, the lowest illustrative dimension ({value}/100). This is a starting point for investigation, not a verified assessment.'
        return 'No dimension is below 50 in the current illustrative index, so the score rule does not flag an investigation candidate.'
    if any(word in q for word in ['highest', 'best', 'score', 'compare', 'lowest', 'better', 'worse']) and ns:
        key = 'cleanliness' if 'cleanliness' in q else 'transportation' if 'transport' in q else 'safety' if 'safety' in q else 'environment' if 'environment' in q else 'facilities' if 'facilit' in q else 'overall'
        attrs = {'cleanliness': lambda n: n.cleanliness, 'transportation': lambda n: n.transport, 'safety': lambda n: n.safety, 'environment': lambda n: n.environment, 'facilities': lambda n: n.facilities_score, 'overall': lambda n: nd(n)['overall']}
        matched = [n for n in ns if n.name.casefold() in q]
        if 'compare' in q and len(matched) >= 2:
            a, b = matched[:2]
            return f'{a.name} scores {attrs[key](a)} and {b.name} scores {attrs[key](b)} for {key} in the current illustrative index.'
        n = sorted(ns, key=attrs[key], reverse='lowest' not in q and 'worst' not in q)[0]
        rank = 'lowest' if 'lowest' in q or 'worst' in q else 'highest'
        return f'{n.name} ({n.district}) has the {rank} {key} score in the current illustrative index: {attrs[key](n)}/100.'
    if 'complaint' in q or 'issue' in q:
        if not cs:
            return 'There are no complaint records to summarize yet.'
        counts = {}
        for c in cs:
            counts[c.category] = counts.get(c.category, 0) + 1
        cat, count = max(counts.items(), key=lambda x: x[1])
        return f'The most recorded category is {cat} ({count} report(s)). The seeded records are illustrative, not official reports.'
    if any(word in q for word in ['neighborhood', 'ankara', 'area', 'district']):
        return 'Neighborhoodly currently covers ' + ', '.join((f'{n.name} ({n.district})' for n in ns)) + '. Scores and reports are illustrative.'
    return "I'm designed to help with Neighborhoodly, including neighborhoods, local services, complaints, community discussions, and area insights. I can't assist with unrelated topics."

@app.get('/api/insights/quality.svg')
def quality_chart(theme: str='dark', s: Session=Depends(db)):
    try:
        import matplotlib
        matplotlib.use('svg')
        import matplotlib.pyplot as plt
        rows = [nd(n) for n in s.query(Neighborhood).all()]
        bg = '#ffffff' if theme == 'light' else '#181B20'
        fg = '#303640' if theme == 'light' else '#d8dde5'
        fig, ax = plt.subplots(figsize=(8, 3.4))
        fig.patch.set_facecolor(bg)
        ax.set_facecolor(bg)
        ax.bar([x['name'] for x in rows], [x['overall'] for x in rows], color='#579BEE')
        ax.set_ylim(0, 100)
        ax.set_title('Neighborhood quality comparison · illustrative index', color=fg)
        ax.tick_params(axis='x', labelrotation=18)
        ax.tick_params(colors=fg)
        ax.set_ylabel('Illustrative index / 100', color=fg)
        ax.spines[:].set_color('#d9dde3' if theme == 'light' else '#444b56')
        fig.tight_layout()
        from io import StringIO
        out = StringIO()
        fig.savefig(out, format='svg', facecolor=fig.get_facecolor())
        plt.close(fig)
        from fastapi.responses import Response
        return Response(out.getvalue(), media_type='image/svg+xml')
    except ImportError:
        raise HTTPException(503, 'Install Matplotlib to generate charts.')

@app.get('/api/rules.pdf')
def rules_pdf():
    p = ROOT / 'Rules' / 'community-rules.pdf'
    if not p.exists():
        raise HTTPException(404, 'Community rules PDF is not generated yet.')
    return FileResponse(p, media_type='application/pdf', filename='community-rules.pdf')