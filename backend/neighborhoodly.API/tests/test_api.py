import base64
import os
import shutil
import tempfile
import uuid
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
_test_data = tempfile.mkdtemp(prefix='neighborhoodly-tests-')
os.environ['NEIGHBORHOODLY_DB'] = str(Path(_test_data) / 'test.db')
os.environ['NEIGHBORHOODLY_UPLOADS'] = str(Path(_test_data) / 'uploads')
from app.main import Comment, Complaint, Neighborhood, Notice, Post, SessionLocal, User, app, answer_question, engine, nd, notification_text_tr, seed


@pytest.fixture(scope='session', autouse=True)
def remove_test_database():
    yield
    engine.dispose()
    shutil.rmtree(_test_data, ignore_errors=True)


def make_client():
    client = TestClient(app)
    token = client.get('/api/auth/csrf').json()['csrf_token']
    return client, {'X-CSRF-Token': token}


def register(client, headers, role='resident'):
    suffix = uuid.uuid4().hex[:10]
    response = client.post('/api/auth/register', headers=headers, json={
        'name': 'Test Resident', 'email': f'{suffix}@example.com',
        'username': f'test_{suffix}', 'password': 'SecureTest123!',
        'agree': True, 'role': role,
    })
    assert response.status_code == 200, response.text
    assert response.json()['role'] == 'resident'
    assert client.post('/api/auth/login', headers=headers, json={
        'username': response.json()['username'], 'password': 'SecureTest123!',
    }).status_code == 200
    return response.json()['username']


def login_as(username):
    client, headers = make_client()
    response = client.post('/api/auth/login', headers=headers, json={
        'username': username, 'password': 'NeighborhoodlyDemo1!',
    })
    assert response.status_code == 200, response.text
    return client, headers


def test_public_data_chart_and_rules():
    client, headers = make_client()
    assert client.get('/api/health').json()['ok']
    neighborhoods = client.get('/api/neighborhoods').json()
    assert len(neighborhoods) == 15
    assert len({row['name'] for row in neighborhoods}) == 15
    cors = client.get('/api/neighborhoods', headers={'Origin': 'http://127.0.0.1:5500'})
    assert cors.headers['access-control-allow-origin'] == 'http://127.0.0.1:5500'
    alternate_local_port = client.get('/api/neighborhoods', headers={'Origin': 'http://localhost:5173'})
    assert alternate_local_port.headers['access-control-allow-origin'] == 'http://localhost:5173'
    assert client.get('/api/facilities').json()
    seeded_posts = client.get('/api/community/posts').json()
    assert seeded_posts and any(post['comments'] for post in seeded_posts)
    assert client.get(f"/api/community/posts/{seeded_posts[0]['id']}").json()['id'] == seeded_posts[0]['id']
    resident, resident_headers = login_as('resident')
    assert resident.get('/api/notifications').json()
    with SessionLocal() as session:
        before = (session.query(User).count(), session.query(Neighborhood).count(), session.query(Complaint).count(), session.query(Post).count(), session.query(Comment).count(), session.query(Notice).count())
        seed(session)
        after = (session.query(User).count(), session.query(Neighborhood).count(), session.query(Complaint).count(), session.query(Post).count(), session.query(Comment).count(), session.query(Notice).count())
        assert after == before
    assert client.get('/api/insights/quality.svg').headers['content-type'].startswith('image/svg+xml')
    assert client.get('/api/rules.pdf').headers['content-type'] == 'application/pdf'
    with SessionLocal() as session:
        area = session.query(Neighborhood).first()
        expected = area.safety * .25 + area.cleanliness * .15 + area.transport * .15 + area.environment * .15 + area.facilities_score * .15 + area.community * .15
        assert nd(area)['overall'] == round(expected, 1)


def test_heatmap_returns_filtered_geocoded_records_from_real_categories():
    client, _ = make_client()
    for category in ('Park', 'Library', 'Health'):
        response = client.get('/api/map/heatmap', params={'source': 'facilities', 'category': category})
        assert response.status_code == 200
        points = response.json()
        assert points and all(point['category'] == category for point in points)
        assert all(isinstance(point['lat'], (int, float)) and isinstance(point['lon'], (int, float)) for point in points)
        assert len({point['id'] for point in points}) == len(points)
    reports = client.get('/api/map/heatmap', params={'source': 'reports', 'category': 'Street lighting'})
    assert reports.status_code == 200
    assert reports.json()
    assert all(point['category'] == 'Street lighting' for point in reports.json())
    assert client.get('/api/map/heatmap', params={'source': 'unknown'}).status_code == 400


def test_assistant_translates_presentation_without_replacing_english_default():
    client, headers = make_client()
    english = client.post('/api/assistant', headers=headers, json={'question': 'an unrelated question'}).json()['answer']
    turkish = client.post('/api/assistant', headers=headers, json={'question': 'an unrelated question', 'language': 'tr'}).json()['answer']
    assert 'I\'m designed to help' in english
    assert 'Neighborhoodly ile ilgili yardım sunabilirim' in turkish
    assert 'temsilidir; resmî ölçüm değildir' in turkish


def test_notification_translation_keeps_user_provided_report_title():
    translated = notification_text_tr('Your report “Broken street lamp” status changed to Resolved.')
    assert translated == '“Broken street lamp” bildiriminizin durumu Çözüldü olarak güncellendi.'


def test_registration_role_lock_csrf_and_complaint_ownership():
    client, headers = make_client()
    data = {'name': 'Denied', 'email': 'denied@example.com', 'username': 'denied', 'password': 'SecureTest123!', 'agree': True}
    assert client.post('/api/auth/register', json=data).status_code == 403
    assert client.post('/api/auth/register', headers=headers, json={**data, 'agree': False}).status_code == 400
    register(client, headers, role='admin')
    area = client.get('/api/neighborhoods').json()[0]
    response = client.post('/api/complaints', headers=headers, json={
        'neighborhood_id': area['id'], 'category': 'Noise', 'title': 'Private test report',
        'description': 'Private to its owner', 'lat': area['lat'], 'lon': area['lon'],
    })
    assert response.status_code == 200
    assert [row['title'] for row in client.get('/api/complaints').json()] == ['Private test report']
    public_points = client.get('/api/map/reports').json()
    assert all((point['lat'], point['lon']) != (area['lat'], area['lon']) for point in public_points)
    assert client.get('/api/admin/summary').status_code == 403
    with SessionLocal() as session:
        user = session.query(User).filter_by(username=client.get('/api/auth/me').json()['username']).first()
        assert user.password_hash != 'SecureTest123!' and user.role == 'resident'
    other, other_headers = make_client()
    register(other, other_headers)
    assert other.get('/api/complaints').json() == []
    assert client.post('/api/auth/logout', headers=headers).status_code == 200
    assert client.get('/api/auth/me').status_code == 401


def test_community_replies_likes_and_moderation_permissions():
    client, headers = make_client()
    register(client, headers)
    area = client.get('/api/neighborhoods').json()[0]
    post = client.post('/api/community/posts', headers=headers, json={
        'neighborhood_id': area['id'], 'category': 'Traffic', 'body': 'Test community question',
    })
    assert post.status_code == 200
    post_id = post.json()['id']
    comment = client.post(f'/api/community/posts/{post_id}/comments', headers=headers, json={'body': 'A comment'})
    assert comment.status_code == 200
    reply = client.post(f'/api/community/posts/{post_id}/comments', headers=headers, json={'body': 'A reply', 'parent_id': comment.json()['id']})
    assert reply.status_code == 200
    assert client.post(f'/api/community/posts/{post_id}/like', headers=headers).json()['liked'] is True
    assert client.delete(f'/api/admin/posts/{post_id}', headers=headers).status_code == 403


def test_admin_post_deletion_and_user_blocking():
    admin, admin_headers = login_as('admin')
    resident, resident_headers = make_client()
    username = register(resident, resident_headers)
    users = admin.get('/api/admin/users').json()
    target = next(user for user in users if user['username'] == username)
    blocked = admin.patch(f"/api/admin/users/{target['id']}/block", headers=admin_headers, json={})
    assert blocked.status_code == 200 and blocked.json()['active'] is False
    assert resident.get('/api/auth/me').status_code == 401
    assert admin.patch(f"/api/admin/users/{target['id']}/unblock", headers=admin_headers, json={}).json()['active'] is True
    assert resident.post('/api/auth/login', headers=resident_headers, json={'username': username, 'password': 'SecureTest123!'}).status_code == 200
    post = admin.get('/api/community/posts').json()[0]
    deleted = admin.delete(f"/api/admin/posts/{post['id']}", headers=admin_headers)
    assert deleted.status_code == 200
    assert all(row['id'] != post['id'] for row in admin.get('/api/community/posts').json())
    assert admin.delete(f"/api/admin/posts/{post['id']}", headers=admin_headers).status_code == 404


def test_assistant_conversations_are_private_and_database_backed():
    owner, owner_headers = make_client()
    register(owner, owner_headers)
    conversation = owner.post('/api/assistant/conversations', headers=owner_headers).json()['id']
    answer = owner.post('/api/assistant', headers=owner_headers, json={
        'question': 'Which neighborhood has the highest transportation score?',
        'conversation_id': conversation,
    })
    assert answer.status_code == 200 and 'score' in answer.json()['answer']
    assert len(owner.get(f'/api/assistant/conversations/{conversation}').json()['messages']) == 2
    localized_history = owner.get(f'/api/assistant/conversations/{conversation}', params={'language': 'tr'}).json()
    assert 'puanı' in localized_history['messages'][1]['content']
    assert owner.get(f'/api/assistant/conversations/{conversation}', params={'language': 'xx'}).status_code == 400
    other, other_headers = make_client()
    other.post('/api/auth/login', headers=other_headers, json={'username': 'resident2', 'password': 'NeighborhoodlyDemo1!'})
    assert other.get(f'/api/assistant/conversations/{conversation}').status_code == 404


def test_supervisor_and_admin_boundaries_and_status_update():
    supervisor, sh = login_as('supervisor')
    assert supervisor.get('/api/admin/summary').status_code == 200
    assert supervisor.get('/api/admin/users').status_code == 403
    admin, ah = login_as('admin')
    assert admin.get('/api/admin/users').status_code == 200
    report = admin.get('/api/admin/summary').json()['complaints'][0]
    result = supervisor.patch(f"/api/admin/complaints/{report['id']}", headers=sh, json={'status': 'Under Review', 'priority': 'High'})
    assert result.status_code == 200 and result.json()['status'] == 'Under Review'


def test_upload_rejects_non_image_and_accepts_small_image():
    client, headers = make_client()
    register(client, headers)
    assert client.post('/api/uploads?kind=avatar', headers=headers, files={'file': ('bad.txt', b'not an image', 'text/plain')}).status_code == 400
    png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=')
    result = client.post('/api/uploads?kind=avatar', headers=headers, files={'file': ('tiny.png', png, 'image/png')})
    assert result.status_code == 200 and client.get(result.json()['url']).status_code == 200


def test_notifications_and_unresolved_priority_rule():
    admin, admin_headers = login_as('admin')
    seed_post = next(post for post in admin.get('/api/community/posts').json() if post['author'] == 'resident')
    response = admin.post(f"/api/community/posts/{seed_post['id']}/comments", headers=admin_headers, json={'body': 'Moderation notification test'})
    assert response.status_code == 200
    resident, resident_headers = login_as('resident')
    notices = resident.get('/api/notifications').json()
    assert notices and any('commented' in item['text'] for item in notices)
    assert resident.post('/api/notifications/read', headers=resident_headers).status_code == 200
    area = resident.get('/api/neighborhoods').json()[0]
    results = []
    for index in range(5):
        results.append(resident.post('/api/complaints', headers=resident_headers, json={
            'neighborhood_id': area['id'], 'category': 'Noise', 'title': f'Priority test {index}',
            'description': 'An additional unresolved demo issue', 'lat': area['lat'], 'lon': area['lon'],
        }))
    assert all(item.status_code == 200 for item in results)
    assert results[-1].json()['priority'] == 'High'


def test_complaint_status_notice_and_private_notification_read():
    admin, admin_headers = login_as('admin')
    resident, resident_headers = login_as('resident')
    report = resident.get('/api/complaints').json()[0]
    changed = admin.patch(f"/api/admin/complaints/{report['id']}", headers=admin_headers, json={'status': 'Under Review', 'priority': 'Critical'})
    assert changed.status_code == 200 and changed.json()['priority'] == 'Critical'
    notices = resident.get('/api/notifications').json()
    status_notice = next(n for n in notices if 'status changed' in n['text'])
    assert resident.post(f"/api/notifications/{status_notice['id']}/read", headers=resident_headers).status_code == 200
    assert next(n for n in resident.get('/api/notifications').json() if n['id'] == status_notice['id'])['read'] is True
    other, other_headers = make_client()
    register(other, other_headers)
    assert other.post(f"/api/notifications/{status_notice['id']}/read", headers=other_headers).status_code == 404


def test_community_district_filter():
    client, _ = make_client()
    posts = client.get('/api/community/posts?district=Çankaya').json()
    assert posts and all(post['district'] == 'Çankaya' for post in posts)


def test_assistant_recurring_rule_and_topic_scope():
    client, headers = make_client()
    with SessionLocal() as session:
        area = session.query(Neighborhood).first()
        user = session.query(User).filter_by(username='resident').first()
        for i in range(5):
            session.add(Complaint(user_id=user.id, neighborhood_id=area.id, category='Street lighting', title=f'Recurring {i}', description='Sample issue', lat=area.lat, lon=area.lon))
        session.commit()
        answer = answer_question('Are there recurring issues?', session.query(Neighborhood).all(), session.query(Complaint).all(), session)
        assert 'meeting the recurring issue threshold' in answer
    response = client.post('/api/assistant', headers=headers, json={'question': 'Tell me a joke'})
    assert response.status_code == 200 and 'designed to help with Neighborhoodly' in response.json()['answer']
    recommendation = client.post('/api/assistant', headers=headers, json={'question': 'Recommend improvements for the neighborhoods'})
    assert 'lowest illustrative dimension' in recommendation.json()['answer']