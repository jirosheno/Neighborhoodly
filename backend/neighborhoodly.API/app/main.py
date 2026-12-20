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

class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    bio: str = Field(default='', max_length=500)
    public: bool = False

def current(request: Request, s: Session):
    uid = request.session.get('uid')
    u = s.get(User, uid) if uid else None
    return u

def role(request, s, *roles):
    u = current(request, s)
    if u.role not in roles:
        raise HTTPException(403, 'Your account cannot perform this action.')
    return u

@app.post('/api/auth/login')
def login(data: Login, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = s.query(User).filter((User.username == data.username) | (User.email == data.username)).first()
    if not u or not u.active or (not pwd.verify(data.password, u.password_hash)):
        raise HTTPException(401, 'Username or password is incorrect.')
    request.session['uid'] = u.id
    return {'id': u.id, 'name': u.name, 'username': u.username, 'role': u.role}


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

@app.post('/api/community/posts')
def create_post(data: PostIn, request: Request, s: Session=Depends(db), csrf=Depends(check_csrf)):
    u = current(request, s)
    if not s.get(Neighborhood, data.neighborhood_id):
        raise HTTPException(404, 'Neighborhood not found.')
    p = Post(user_id=u.id, image_url=data.image_url or '', **data.model_dump(exclude={'image_url'}))
    s.add(p)
    s.commit()
    return {'id': p.id}
