-- =====================================================================
-- LEARNOTECH SOLUTIONS - SUPABASE DATABASE & STORAGE INITIALIZATION SQL
-- =====================================================================
-- How to run this:
-- 1. Open your Supabase Dashboard: https://supabase.com/dashboard
-- 2. Select your project.
-- 3. In the left navigation, click "SQL Editor".
-- 4. Paste the entire content of this file and click "Run".
-- =====================================================================

-- 1. Create tables
CREATE TABLE IF NOT EXISTS public.adverts (
    id TEXT PRIMARY KEY,
    tag TEXT NOT NULL DEFAULT 'What''s new',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    image_url TEXT,
    button_label TEXT,
    button_url TEXT,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.accessories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    price NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'USD',
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.articles (
    id TEXT PRIMARY KEY,
    tag TEXT NOT NULL DEFAULT 'Article',
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    cover_url TEXT,
    content_html TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.repair_content (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL DEFAULT 'category',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    button_label TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL DEFAULT 'website',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.page_views (
    pv_id TEXT PRIMARY KEY,
    day DATE NOT NULL,
    path TEXT NOT NULL,
    referrer TEXT NOT NULL DEFAULT '',
    utm_source TEXT NOT NULL DEFAULT '',
    utm_medium TEXT NOT NULL DEFAULT '',
    utm_campaign TEXT NOT NULL DEFAULT '',
    device TEXT NOT NULL DEFAULT 'Other',
    browser TEXT NOT NULL DEFAULT 'Other',
    os TEXT NOT NULL DEFAULT 'Other',
    screen TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    tz TEXT NOT NULL DEFAULT '',
    visitor_id TEXT NOT NULL,
    duration_s INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.adverts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repair_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.page_views TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.adverts, public.accessories, public.newsletter_subscribers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.articles, public.repair_content TO service_role;

-- 3. Create Public Read Policies for website visitors
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'adverts' AND policyname = 'Allow public read access for adverts'
    ) THEN
        CREATE POLICY "Allow public read access for adverts"
            ON public.adverts FOR SELECT
            USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'accessories' AND policyname = 'Allow public read access for accessories'
    ) THEN
        CREATE POLICY "Allow public read access for accessories"
            ON public.accessories FOR SELECT
            USING (true);
    END IF;
END $$;

-- 4. Keep writes behind the server-side service role.
DROP POLICY IF EXISTS "Allow all actions for service role on adverts" ON public.adverts;
CREATE POLICY "Allow all actions for service role on adverts"
    ON public.adverts FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all actions for service role on accessories" ON public.accessories;
CREATE POLICY "Allow all actions for service role on accessories"
    ON public.accessories FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- 5. Set up Storage Bucket: learnotech-media
-- Creates public bucket if it does not already exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'learnotech-media',
    'learnotech-media',
    true,
    52428800, -- 50 MB limit for direct signed media uploads
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 52428800,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];

-- Storage Policies for learnotech-media bucket
DO $$
BEGIN
    -- Public Read
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Public Access to learnotech-media'
    ) THEN
        CREATE POLICY "Public Access to learnotech-media"
            ON storage.objects FOR SELECT
            USING (bucket_id = 'learnotech-media');
    END IF;

END $$;

DROP POLICY IF EXISTS "Allow write access to learnotech-media" ON storage.objects;
CREATE POLICY "Allow write access to learnotech-media"
    ON storage.objects FOR ALL TO service_role
    USING (bucket_id = 'learnotech-media')
    WITH CHECK (bucket_id = 'learnotech-media');

-- 6. Indices for fast querying
CREATE INDEX IF NOT EXISTS idx_adverts_published_created ON public.adverts (published DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_accessories_active_sort ON public.accessories (is_active DESC, sort_order ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_created ON public.newsletter_subscribers (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_views_day ON public.page_views (day);
CREATE INDEX IF NOT EXISTS idx_page_views_created ON public.page_views (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_views_visitor_day ON public.page_views (visitor_id, day);
CREATE INDEX IF NOT EXISTS idx_articles_published_created ON public.articles (published DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repair_content_sort ON public.repair_content (sort_order ASC, title ASC);

CREATE OR REPLACE FUNCTION public.analytics_summary(p_days INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
WITH settings AS (
    SELECT
        LEAST(GREATEST(COALESCE(p_days, 30), 1), 365) AS days,
        timezone('Africa/Harare', now())::date AS today
),
period AS (
    SELECT
        s.days,
        s.today,
        s.today - (s.days - 1) AS start_day
    FROM settings s
),
filtered AS (
    SELECT pv.*
    FROM public.page_views pv
    CROSS JOIN period p
    WHERE pv.day BETWEEN p.start_day AND p.today
),
daily AS (
    SELECT
        f.day,
        COUNT(*) AS views,
        COUNT(DISTINCT NULLIF(f.visitor_id, '')) AS visitors
    FROM filtered f
    GROUP BY f.day
),
series AS (
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'day', to_char(days.day, 'YYYY-MM-DD'),
                'views', COALESCE(daily.views, 0),
                'visitors', COALESCE(daily.visitors, 0)
            ) ORDER BY days.day
        ),
        '[]'::jsonb
    ) AS value
    FROM period p
    CROSS JOIN LATERAL generate_series(p.start_day, p.today, interval '1 day') AS days(day)
    LEFT JOIN daily ON daily.day = days.day::date
),
totals AS (
    SELECT jsonb_build_object(
        'views', COUNT(f.pv_id),
        'visitors', COUNT(DISTINCT NULLIF(f.visitor_id, '')),
        'todayViews', COUNT(*) FILTER (WHERE f.day = p.today),
        'todayVisitors', COUNT(DISTINCT NULLIF(f.visitor_id, '')) FILTER (WHERE f.day = p.today),
        'avgDuration', COALESCE(ROUND(AVG(NULLIF(f.duration_s, 0))), 0)
    ) AS value
    FROM period p
    LEFT JOIN filtered f ON TRUE
),
pages AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT path AS name, COUNT(*) AS n FROM filtered GROUP BY path ORDER BY n DESC LIMIT 10) x
),
referrers AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT referrer AS name, COUNT(*) AS n FROM filtered WHERE referrer <> '' GROUP BY referrer ORDER BY n DESC LIMIT 10) x
),
campaigns AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (
        SELECT COALESCE(NULLIF(utm_campaign, ''), NULLIF(utm_source, ''), 'Unassigned') AS name, COUNT(*) AS n
        FROM filtered
        WHERE utm_campaign <> '' OR utm_source <> ''
        GROUP BY 1 ORDER BY n DESC LIMIT 10
    ) x
),
devices AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT device AS name, COUNT(*) AS n FROM filtered GROUP BY device ORDER BY n DESC LIMIT 10) x
),
browsers AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT browser AS name, COUNT(*) AS n FROM filtered GROUP BY browser ORDER BY n DESC LIMIT 10) x
),
operating_systems AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT os AS name, COUNT(*) AS n FROM filtered GROUP BY os ORDER BY n DESC LIMIT 10) x
),
countries AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT country AS name, COUNT(*) AS n FROM filtered WHERE country <> '' GROUP BY country ORDER BY n DESC LIMIT 10) x
),
timezones AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', x.name, 'n', x.n) ORDER BY x.n DESC), '[]'::jsonb) AS value
    FROM (SELECT tz AS name, COUNT(*) AS n FROM filtered WHERE tz <> '' GROUP BY tz ORDER BY n DESC LIMIT 10) x
),
recent AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        't', x.created_at,
        'path', x.path,
        'device', x.device,
        'browser', x.browser,
        'country', x.country,
        's', x.duration_s
    ) ORDER BY x.created_at DESC), '[]'::jsonb) AS value
    FROM (SELECT created_at, path, device, browser, country, duration_s FROM filtered ORDER BY created_at DESC LIMIT 30) x
)
SELECT jsonb_build_object(
    'days', (SELECT days FROM period),
    'totals', totals.value,
    'series', series.value,
    'pages', pages.value,
    'referrers', referrers.value,
    'campaigns', campaigns.value,
    'devices', devices.value,
    'browsers', browsers.value,
    'os', operating_systems.value,
    'countries', countries.value,
    'timezones', timezones.value,
    'recent', recent.value
)
FROM totals, series, pages, referrers, campaigns, devices, browsers, operating_systems, countries, timezones, recent;
$$;

REVOKE ALL ON FUNCTION public.analytics_summary(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.analytics_summary(INTEGER) TO service_role;

-- admin password storage
create table if not exists public.admin_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default timezone('utc'::text, now())
);
alter table public.admin_settings enable row level security;
