// Role 'admin-assistant' = akses setara admin, kecuali area yang memakai requireStrictAdmin
// (komisi, analisis margin, manajemen pengguna) dan laporan kas mingguan/bulanan.
function deny(req, res) {
  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin.' });
  }
  req.flash('error', 'Akses ditolak. Anda tidak memiliki izin ke halaman tersebut.');
  return res.redirect('/');
}

function requireRole(role) {
  return function (req, res, next) {
    if (!req.session?.user) {
      return res.redirect('/login');
    }
    const userRole = req.session.user.hak_akses;

    // Admin has access to everything
    if (userRole === 'admin') {
      return next();
    }

    // Admin-assistant is treated as admin for admin-level routes
    if (role === 'admin' && userRole === 'admin-assistant') {
      return next();
    }

    if (userRole === role) {
      return next();
    }

    return deny(req, res);
  };
}

function requireAnyOf(roles) {
  return function (req, res, next) {
    if (!req.session?.user) {
      return res.redirect('/login');
    }
    const userRole = req.session.user.hak_akses;

    if (roles.includes(userRole)) {
      return next();
    }

    return deny(req, res);
  };
}

module.exports = {
  requireRole,
  requireAnyOf,
  requireAdmin: requireRole('admin'),
  requireStrictAdmin: requireAnyOf(['admin']),
  requireGudang: requireRole('gudang'),
  requireAdminOrGudang: requireAnyOf(['admin', 'admin-assistant', 'gudang']),
};
