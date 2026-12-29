-- Tables of the Ecofleet backend. The server creates them by itself when it starts.
-- All dates are stored in UTC.

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL DEFAULT 'Admin',
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  last_login_at DATETIME(3) NULL,
  password_changed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contacts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  form_type ENUM('enquiry', 'contact', 'demo') NOT NULL DEFAULT 'enquiry',
  name VARCHAR(100) NOT NULL,
  phone CHAR(10) NOT NULL,
  email VARCHAR(200) NOT NULL DEFAULT '',
  pincode VARCHAR(120) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL DEFAULT '',
  model VARCHAR(100) NOT NULL DEFAULT '',
  quantity INT UNSIGNED NULL,
  subject VARCHAR(200) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  source VARCHAR(200) NOT NULL DEFAULT '',
  status ENUM('new', 'contacted', 'converted', 'closed') NOT NULL DEFAULT 'new',
  notes TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY idx_contacts_created (created_at),
  KEY idx_contacts_type_status (form_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per picture or video uploaded in the admin panel.
-- slot is "hero-video" or "product/<vehicle or page id>"
CREATE TABLE IF NOT EXISTS site_media (
  slot VARCHAR(80) NOT NULL PRIMARY KEY,
  filename VARCHAR(100) NOT NULL,
  original_name VARCHAR(200) NOT NULL DEFAULT '',
  mime_type VARCHAR(50) NOT NULL,
  size INT UNSIGNED NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
