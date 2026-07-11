export const ERROR_KEY_MAP: Record<string, Record<string, string>> = {
  dateOfBirth: {
    required: 'app.staff-management.error.date.of.birth',
    invalidDate: 'app.staff-management.error.invalid.date',
    minlength: 'app.staff-management.error.min.length',
  },
  mobileNumber: {
    required: 'app.error.mobile.number',
    minlength: 'app.error.mobile.number.length',
  },
  foodAllowance: {
    required: 'app.field-staff-category.error.food.allowance',
    min: 'app.field-staff-category.error.food.allowance.min.value',
  },
  balanceLimit: {
    required: 'app.field-staff-category.error.balance.limit',
    min: 'app.field-staff-category.error.balance.limit.min.value',
  },
  categoryName: {
    required: 'app.field-staff-category.error.category.name',
    minlength: 'app.field-staff-category.error.category.name.minlength',
    maxlength: 'app.field-staff-category.error.category.name.maxlength',
  },
  description: {
    required: 'app.field-staff-category.error.description',
    minlength: 'app.field-staff-category.error.description.minlength',
    maxlength: 'app.field-staff-category.error.description.maxlength',
  },
};
