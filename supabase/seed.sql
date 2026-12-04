-- Seed data for Creative Diesel Services and Consultancy

insert into company_settings (id) values (1) on conflict (id) do nothing;
insert into quotation_counters (id) values (1) on conflict (id) do nothing;
insert into service_types (name, is_system) values ('OIL SERVICE', true) on conflict (name) do nothing;

insert into products (material_no, description, hsn, gst_rate, rate, rate_includes_gst, unit)
values
  ('006002508F1-PB', 'ENGINE OIL FILTER', '84212300', 18, 441.00, true, 'NOS'),
  ('006001918A91-PB', 'SERVICE KIT FOR ELEMENTS OF FUEL FILTER', '84212900', 18, 287.00, true, 'NOS'),
  ('VAL-PWR-675', 'VALVOLINE POWEROL SUPER PREMIUM OIL 6.75 LTR CAN', '27101980', 18, 3210.00, true, 'NOS'),
  ('VAL-PWR-1', 'VALVOLINE POWEROL SUPER PREMIUM OIL 1 LTR CAN', '27101980', 18, 484.00, true, 'NOS'),
  ('MISC-001', 'Miscellaneous (Dhoti/Taflone/Ins Tape)', '52030000', 5, 230.00, true, 'NOS'),
  ('COOLANT-001', 'COOLANT', '38200000', 18, 239.00, true, 'NOS'),
  ('DW-001', 'DISTILLED WATER', '28530010', 5, 30.00, true, 'NOS'),
  ('PF-001', 'PACKING AND FORWARDING CHARGES', '998719', 18, 590.00, true, 'NOS'),
  ('SVC-OIL', 'SERVICE CHARGES TOWARDS OIL CHANGE SERVICE AND OTHER GENERAL CHECK UP.', '998719', 18, 2950.00, true, 'NOS')
on conflict (material_no) do nothing;
