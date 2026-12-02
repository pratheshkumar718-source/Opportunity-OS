from app.models import Notification


def notify(db, business_id, title, body, kind="info", link="", user_id=None):
    n = Notification(business_id=business_id, title=title, body=body, kind=kind, link=link, user_id=user_id)
    db.add(n)
    db.commit()
    return n
