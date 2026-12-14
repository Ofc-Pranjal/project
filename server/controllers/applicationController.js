import Application, {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
} from "../models/Application.js";

const SORTABLE_FIELDS = new Set([
  "company",
  "role",
  "status",
  "type",
  "appliedDate",
  "followUpDate",
  "salary",
  "createdAt",
  "updatedAt",
]);

const UPDATABLE_FIELDS = [
  "company",
  "role",
  "type",
  "location",
  "source",
  "jobUrl",
  "salary",
  "status",
  "appliedDate",
  "followUpDate",
  "notes",
];

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const notFound = (res) =>
  res.status(404).json({
    success: false,
    error: { message: "Application not found" },
  });

async function findOwned(req, res) {
  const application = await Application.findOne({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!application) {
    notFound(res);
    return null;
  }
  return application;
}

function parseSort(raw) {
  if (!raw || typeof raw !== "string") return { createdAt: -1 };
  const desc = raw.startsWith("-");
  const field = desc ? raw.slice(1) : raw;
  if (!SORTABLE_FIELDS.has(field)) return { createdAt: -1 };
  return { [field]: desc ? -1 : 1 };
}

// GET /api/applications
export async function listApplications(req, res, next) {
  try {
    const filter = { user: req.user._id };
    const { status, type, q } = req.query;

    if (status && APPLICATION_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (type && APPLICATION_TYPES.includes(type)) {
      filter.type = type;
    }
    if (q && typeof q === "string" && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), "i");
      filter.$or = [{ company: regex }, { role: regex }];
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    let limit = parseInt(req.query.limit, 10) || 20;
    limit = Math.min(50, Math.max(1, limit));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Application.find(filter)
        .sort(parseSort(req.query.sort))
        .skip(skip)
        .limit(limit),
      Application.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: { items, total, page, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/applications
export async function createApplication(req, res, next) {
  try {
    const application = await Application.create({
      ...req.body,
      user: req.user._id,
    });
    res.status(201).json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
}

// GET /api/applications/stats  (registered before /:id)
export async function getStats(req, res, next) {
  try {
    const now = new Date();
    const [result] = await Application.aggregate([
      { $match: { user: req.user._id } },
      {
        $facet: {
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ],
          total: [{ $group: { _id: null, count: { $sum: 1 } } }],
          responded: [
            {
              $match: {
                status: { $in: ["oa", "interview", "offer", "rejected"] },
              },
            },
            { $group: { _id: null, count: { $sum: 1 } } },
          ],
          overdueFollowUps: [
            {
              $match: {
                followUpDate: { $lt: now },
                status: { $nin: ["offer", "rejected", "ghosted"] },
              },
            },
            { $group: { _id: null, count: { $sum: 1 } } },
          ],
        },
      },
    ]);

    const byStatus = Object.fromEntries(
      APPLICATION_STATUSES.map((s) => [s, 0])
    );
    for (const row of result?.byStatus ?? []) {
      if (row._id in byStatus) byStatus[row._id] = row.count;
    }

    const total = result?.total?.[0]?.count ?? 0;
    const responded = result?.responded?.[0]?.count ?? 0;
    const nonWishlist = total - (byStatus.wishlist ?? 0);
    const responseRate = nonWishlist > 0 ? responded / nonWishlist : 0;

    res.status(200).json({
      success: true,
      data: {
        byStatus,
        total,
        responseRate,
        overdueFollowUps: result?.overdueFollowUps?.[0]?.count ?? 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/applications/:id
export async function getApplication(req, res, next) {
  try {
    const application = await findOwned(req, res);
    if (!application) return;
    res.status(200).json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/applications/:id
export async function updateApplication(req, res, next) {
  try {
    const application = await findOwned(req, res);
    if (!application) return;
    for (const field of UPDATABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        application[field] = req.body[field];
      }
    }
    await application.save();
    res.status(200).json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/applications/:id/status
export async function updateStatus(req, res, next) {
  try {
    const application = await findOwned(req, res);
    if (!application) return;
    application.status = req.body.status;
    await application.save();
    res.status(200).json({ success: true, data: { application } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/applications/:id
export async function deleteApplication(req, res, next) {
  try {
    const application = await findOwned(req, res);
    if (!application) return;
    const id = application._id;
    await application.deleteOne();
    res.status(200).json({ success: true, data: { id } });
  } catch (err) {
    next(err);
  }
}
