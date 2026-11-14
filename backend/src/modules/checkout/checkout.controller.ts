import { Request, Response, NextFunction } from "express";
import { checkoutService } from "./checkout.service";
import { sendResponse } from "../../utils/apiResponse";
import { CreateCheckoutSessionInput, CreateRazorpayCheckoutInput } from "./checkout.validation";

export class CheckoutController {
  /**
   * POST /api/checkout/create-session
   * Validates cart & customer, retrieves real database prices,
   * creates PENDING order, initializes Stripe session, and returns checkout URL.
   */
  async createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateCheckoutSessionInput;
      const result = await checkoutService.createSession(
        body,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Stripe checkout session created successfully.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/checkout/razorpay/create
   * Validates cart & customer, retrieves real database prices,
   * creates PENDING order, initializes Razorpay order and UPI QR details.
   */
  async createRazorpayCheckout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateRazorpayCheckoutInput;
      const result = await checkoutService.createRazorpayCheckout(
        body,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Razorpay UPI QR checkout created successfully.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const checkoutController = new CheckoutController();
