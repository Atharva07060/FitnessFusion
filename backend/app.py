"""AS Fitness Fusion API. Configure PostgreSQL and secrets in backend/.env."""
import os
from datetime import datetime, timedelta, timezone
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, get_jwt_identity, jwt_required
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()
db = SQLAlchemy()
migrate = Migrate()


class TimestampMixin:
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class Admin(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(254), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)


class Member(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(24), nullable=False, index=True)
    email = db.Column(db.String(254))
    plan_id = db.Column(db.Integer, db.ForeignKey('membership_plan.id', ondelete='SET NULL'))
    status = db.Column(db.String(20), nullable=False, default='active', index=True)
    starts_at = db.Column(db.Date)
    ends_at = db.Column(db.Date)
    plan = db.relationship('MembershipPlan')


class Trainer(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(120), nullable=False)
    experience_years = db.Column(db.Integer, nullable=False, default=0)
    expertise = db.Column(db.Text, nullable=False, default='')
    certifications = db.Column(db.Text, nullable=False, default='')
    photo_url = db.Column(db.String(500))
    social_url = db.Column(db.String(500))
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)


class Program(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(60), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False)
    difficulty = db.Column(db.String(30), nullable=False, default='All levels')
    image_url = db.Column(db.String(500))
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)


class MembershipPlan(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    duration_days = db.Column(db.Integer, nullable=False)
    price_inr = db.Column(db.Integer, nullable=False)
    benefits = db.Column(db.JSON, nullable=False, default=list)
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)


class Testimonial(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    author = db.Column(db.String(120), nullable=False)
    quote = db.Column(db.Text, nullable=False)
    program = db.Column(db.String(100), nullable=False, default='')
    rating = db.Column(db.Integer, nullable=False, default=5)
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)


class GalleryImage(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    image_url = db.Column(db.String(500), nullable=False)
    alt_text = db.Column(db.String(250), nullable=False, default='')
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)


class ClassSchedule(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(60), nullable=False, index=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('trainer.id', ondelete='SET NULL'))
    starts_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    capacity = db.Column(db.Integer, nullable=False, default=12)
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    trainer = db.relationship('Trainer')


class Enquiry(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(24), nullable=False, index=True)
    email = db.Column(db.String(254))
    interest = db.Column(db.String(80), nullable=False, default='Membership')
    message = db.Column(db.Text, nullable=False, default='')
    status = db.Column(db.String(20), nullable=False, default='new', index=True)


class Booking(db.Model, TimestampMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(24), nullable=False, index=True)
    class_name = db.Column(db.String(120), nullable=False)
    scheduled_at = db.Column(db.String(80), nullable=False)
    class_schedule_id = db.Column(db.Integer, db.ForeignKey('class_schedule.id', ondelete='SET NULL'))
    status = db.Column(db.String(20), nullable=False, default='pending', index=True)


def payload_error(message, status=400):
    return jsonify(error=message), status


def admin_only(fn):
    @wraps(fn)
    @jwt_required()
    def wrapped(*args, **kwargs):
        if get_jwt_identity() != 'admin':
            return payload_error('Administrator access required.', 403)
        return fn(*args, **kwargs)
    return wrapped


def serialize(model):
    return {column.name: getattr(model, column.name) for column in model.__table__.columns}


def create_app():
    app = Flask(__name__)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.getenv('DATABASE_URL', 'postgresql+psycopg://asff_user:change_me@localhost:5432/asff'),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JWT_SECRET_KEY=os.getenv('JWT_SECRET_KEY', 'development-only-change-me'),
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(hours=8),
        MAX_CONTENT_LENGTH=8 * 1024 * 1024,
    )
    origins = os.getenv('FRONTEND_ORIGIN', 'http://localhost:8000').split(',')
    CORS(app, resources={r'/api/*': {'origins': [x.strip() for x in origins]}})
    db.init_app(app); migrate.init_app(app, db); JWTManager(app)

    @app.get('/api/health')
    def health():
        return jsonify(status='ok', service='AS Fitness Fusion')

    @app.post('/api/enquiries')
    def create_enquiry():
        data = request.get_json(silent=True) or {}
        name, phone = str(data.get('name', '')).strip(), str(data.get('phone', '')).strip()
        if len(name) < 2 or len(name) > 120 or len(phone) < 10 or len(phone) > 24:
            return payload_error('Enter a valid name and mobile number.')
        email = str(data.get('email') or '').strip() or None
        if email and (len(email) > 254 or '@' not in email):
            return payload_error('Enter a valid email address.')
        item = Enquiry(name=name, phone=phone, email=email,
                       interest=str(data.get('interest') or 'Membership')[:80],
                       message=str(data.get('message') or '')[:3000])
        db.session.add(item); db.session.commit()
        return jsonify(id=item.id, status=item.status, message='Enquiry received.'), 201

    @app.post('/api/bookings')
    def create_booking():
        data = request.get_json(silent=True) or {}
        name, phone = str(data.get('name', '')).strip(), str(data.get('phone', '')).strip()
        class_name = str(data.get('class_name', '')).strip()
        scheduled = str(data.get('scheduled_at', '')).strip()
        if len(name) < 2 or len(phone) < 10 or not class_name or not scheduled:
            return payload_error('Name, mobile, class and requested session are required.')
        item = Booking(name=name[:120], phone=phone[:24], class_name=class_name[:120], scheduled_at=scheduled[:80])
        db.session.add(item); db.session.commit()
        return jsonify(id=item.id, status=item.status, message='Booking request received for confirmation.'), 201

    @app.post('/api/auth/login')
    def login():
        data = request.get_json(silent=True) or {}
        admin = Admin.query.filter_by(email=str(data.get('email', '')).strip().lower()).first()
        if not admin or not check_password_hash(admin.password_hash, str(data.get('password', ''))):
            return payload_error('Invalid email or password.', 401)
        return jsonify(access_token=create_access_token(identity='admin'))

    @app.get('/api/auth/me')
    @admin_only
    def current_admin():
        return jsonify(role='admin')

    @app.get('/api/dashboard')
    @admin_only
    def dashboard():
        return jsonify(members=Member.query.count(), active_members=Member.query.filter_by(status='active').count(),
                       new_enquiries=Enquiry.query.filter_by(status='new').count(),
                       pending_bookings=Booking.query.filter_by(status='pending').count(),
                       bookings=Booking.query.count())

    @app.get('/api/trainers')
    def public_trainers():
        return jsonify([serialize(x) for x in Trainer.query.filter_by(active=True).order_by(Trainer.name).all()])

    @app.get('/api/programs')
    def public_programs():
        return jsonify([serialize(x) for x in Program.query.filter_by(active=True).order_by(Program.name).all()])

    @app.get('/api/plans')
    def public_plans():
        return jsonify([serialize(x) for x in MembershipPlan.query.filter_by(active=True).order_by(MembershipPlan.price_inr).all()])

    @app.get('/api/classes')
    def public_classes():
        now = datetime.now(timezone.utc)
        return jsonify([serialize(x) for x in ClassSchedule.query.filter_by(active=True).filter(ClassSchedule.starts_at >= now).order_by(ClassSchedule.starts_at).limit(100).all()])

    @app.get('/api/testimonials')
    def public_testimonials():
        return jsonify([serialize(x) for x in Testimonial.query.filter_by(active=True).order_by(Testimonial.id.desc()).all()])

    @app.get('/api/gallery')
    def public_gallery():
        return jsonify([serialize(x) for x in GalleryImage.query.filter_by(active=True).order_by(GalleryImage.id.desc()).all()])

    @app.route('/api/admin/<resource>', methods=['GET', 'POST'])
    @admin_only
    def manage_resource(resource):
        models = {'members': Member, 'trainers': Trainer, 'programs': Program, 'plans': MembershipPlan,
                  'classes': ClassSchedule, 'bookings': Booking, 'enquiries': Enquiry,
                  'testimonials': Testimonial, 'gallery': GalleryImage}
        model = models.get(resource)
        if model is None:
            return payload_error('Unknown resource.', 404)
        if request.method == 'GET':
            return jsonify([serialize(x) for x in model.query.order_by(model.id.desc()).limit(500).all()])
        data = request.get_json(silent=True) or {}
        allowed = {column.name for column in model.__table__.columns} - {'id', 'created_at', 'updated_at'}
        item = model(**{key: value for key, value in data.items() if key in allowed})
        db.session.add(item); db.session.commit()
        return jsonify(serialize(item)), 201

    @app.route('/api/admin/<resource>/<int:item_id>', methods=['PATCH', 'DELETE'])
    @admin_only
    def edit_resource(resource, item_id):
        models = {'members': Member, 'trainers': Trainer, 'programs': Program, 'plans': MembershipPlan,
                  'classes': ClassSchedule, 'bookings': Booking, 'enquiries': Enquiry,
                  'testimonials': Testimonial, 'gallery': GalleryImage}
        model = models.get(resource)
        item = model.query.get_or_404(item_id) if model else None
        if item is None:
            return payload_error('Unknown resource.', 404)
        if request.method == 'DELETE':
            db.session.delete(item); db.session.commit(); return '', 204
        allowed = {column.name for column in model.__table__.columns} - {'id', 'created_at', 'updated_at'}
        for key, value in (request.get_json(silent=True) or {}).items():
            if key in allowed: setattr(item, key, value)
        db.session.commit(); return jsonify(serialize(item))

    @app.cli.command('create-admin')
    def create_admin():
        email = os.getenv('ADMIN_EMAIL', '').strip().lower()
        password = os.getenv('ADMIN_PASSWORD', '')
        if not email or len(password) < 12:
            raise SystemExit('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in backend/.env first.')
        with app.app_context():
            admin = Admin.query.filter_by(email=email).first() or Admin(email=email, password_hash='')
            admin.password_hash = generate_password_hash(password)
            db.session.add(admin); db.session.commit()
        print(f'Admin account ready for {email}')

    @app.errorhandler(413)
    def upload_too_large(_error):
        return payload_error('Request is too large.', 413)

    @app.errorhandler(500)
    def server_error(_error):
        db.session.rollback()
        return payload_error('The server could not complete the request.', 500)
    return app


app = create_app()
