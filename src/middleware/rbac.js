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

    if (userRole === role) {
      return next();
    }

    // If request is an API/AJAX call
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin.' });
    }

    // Normal page load
    req.flash('error', 'Akses ditolak. Anda tidak memiliki izin ke halaman tersebut.');
    return res.redirect('/');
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

    // If request is an API/AJAX call
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin.' });
    }

    // Normal page load
    req.flash('error', 'Akses ditolak. Anda tidak memiliki izin ke halaman tersebut.');
    return res.redirect('/');
  };
}

module.exports = {
  requireRole,
  requireAdmin: requireRole('admin'),
  requireGudang: requireRole('gudang'),
  requireAdminOrGudang: requireAnyOf(['admin', 'gudang']),
  requireAdminOrKasir: requireAnyOf(['admin', 'kasir']),
};
