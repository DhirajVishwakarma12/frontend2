import { Router } from "express";
import { createInvoice, deleteAllInvoices, deleteInvoice, getInvoice, listInvoices, updateInvoice } from "../controllers/invoiceController.js";
import { requireSession } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use(requireSession);
router.get("/", listInvoices);
router.post("/", createInvoice);
router.delete("/", requireRole("admin"), deleteAllInvoices);
router.get("/:invoiceId", getInvoice);
router.put("/:invoiceId", updateInvoice);
router.delete("/:invoiceId", requireRole("admin"), deleteInvoice);

export default router;
