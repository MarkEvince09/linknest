from database import engine
from sqlalchemy import text

with engine.begin() as conn:
    try:
        conn.execute(text('DROP TABLE IF EXISTS landing_buttons'))
        conn.execute(text('DROP TABLE IF EXISTS landing_pages'))
        print("Dropped landing_buttons and landing_pages")
    except Exception as e:
        print(f"Error dropping tables: {e}")

    try:
        conn.execute(text('ALTER TABLE short_urls DROP COLUMN has_landing_page'))
        print("Dropped column has_landing_page")
    except Exception as e:
        print(f"Error dropping column: {e}")
