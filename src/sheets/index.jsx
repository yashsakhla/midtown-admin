import { useHotel } from '../store/HotelContext';
import {
  CloseDaySheet, EditEntrySheet, StartDaySheet, EntrySheet, EntryViewSheet,
  OpeningBalanceSheet, WorkingDateSheet
} from './EntrySheets';
import { EditGuestSheet, GuestsSheet } from './GuestSheets';
import {
  AddBookingSheet, BookingsSheet, BookingViewSheet, EditBookingSheet, ExpensesSheet,
  AddMenuItemSheet, AddStockSheet, EditMenuItemSheet, EditOnlineOrderSheet, EditStockSheet, GstInvoiceSheet, InventorySheet, KotSheet, OnlineOrderSheet
} from './OpsSheets';
import { AddStaffSheet, EditStaffSheet, StaffSheet } from './StaffSheets';
import { PaymentSheet } from './PaymentSheet';
import RequestSheet from './RequestSheet';
import { BillSheet } from './BillSheet';
import { LaundryOrderSheet, LaundrySheet } from './LaundrySheets';
import { ExportSheet } from './ReportSheet';
import { CheckOutSheet } from './CheckOutSheet';
import { CustomerSheet, CustomersSheet } from './CustomerSheets';
import {
  AddGuestSheet, AddRoomSheet, CheckInSheet, EditRoomSheet, MaintenanceSheet, RemoveGuestSheet, RoomSheet, ShiftRoomSheet
} from './RoomSheets';

const SHEETS = {
  room: RoomSheet,
  addRoom: AddRoomSheet,
  checkIn: CheckInSheet,
  checkOut: CheckOutSheet,
  payment: PaymentSheet,
  shiftRoom: ShiftRoomSheet,
  addGuest: AddGuestSheet,
  removeGuest: RemoveGuestSheet,
  editRoom: EditRoomSheet,
  maintenance: MaintenanceSheet,
  customers: CustomersSheet,
  customer: CustomerSheet,
  entry: EntrySheet,
  entryView: EntryViewSheet,
  editEntry: EditEntrySheet,
  openingBalance: OpeningBalanceSheet,
  closeDay: CloseDaySheet,
  startDay: StartDaySheet,
  workingDate: WorkingDateSheet,
  kot: KotSheet,
  onlineOrder: OnlineOrderSheet,
  editOnlineOrder: EditOnlineOrderSheet,
  bill: BillSheet,
  laundry: LaundrySheet,
  laundryOrder: LaundryOrderSheet,
  bookings: BookingsSheet,
  booking: AddBookingSheet,
  bookingView: BookingViewSheet,
  bookingEdit: EditBookingSheet,
  inventory: InventorySheet,
  addStock: AddStockSheet,
  editStock: EditStockSheet,
  addStaff: AddStaffSheet,
  editStaff: EditStaffSheet,
  addMenuItem: AddMenuItemSheet,
  editMenuItem: EditMenuItemSheet,
  staff: StaffSheet,
  expenses: ExpensesSheet,
  invoice: GstInvoiceSheet,
  guests: GuestsSheet,
  editGuest: EditGuestSheet,
  export: ExportSheet,
  request: RequestSheet
};

/** Renders whichever sheet the store has open. */
export default function SheetHost() {
  const { sheet } = useHotel();
  if (!sheet) return null;

  const Component = SHEETS[sheet.type];
  if (!Component) return null;

  // Keying on type + props remounts the sheet so each one starts with fresh
  // form state rather than inheriting the previous sheet's values.
  return <Component key={`${sheet.type}:${JSON.stringify(sheet.props)}`} {...sheet.props} />;
}
