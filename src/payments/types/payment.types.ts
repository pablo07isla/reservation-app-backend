/**
 * Define a shared Payment type interface that matches our Payment model structure.
 * This provides consistent typing across the payments module.
 */
export interface Payment {
  id: string;
  bookingId: string;
  amount: number;
  method: string;
  notes?: string;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
  booking?: any; // This could be more strongly typed if needed
}