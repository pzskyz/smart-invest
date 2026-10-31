-- 0001: Mở rộng check constraint cho multi-currency + cashflow mode
--  valuation_mode: thêm 'cashflow' (cho tài sản dòng tiền: cho thuê, cho vay, điện mặt trời...)
--  transaction.type: thêm 'escrow' = "Vốn góp" (dùng cho tài sản cashflow thay cho 'buy')

-- 1. Mở rộng valuation_mode check trên asset_item
ALTER TABLE "asset_item" DROP CONSTRAINT "asset_item_valuation_mode_ck";
--> statement-breakpoint
ALTER TABLE "asset_item" ADD CONSTRAINT "asset_item_valuation_mode_ck"
	CHECK (valuation_mode IN ('auto', 'manual', 'cashflow'));
--> statement-breakpoint
-- 2. Mở rộng transaction.type check thêm 'escrow'
ALTER TABLE "transaction" DROP CONSTRAINT "transaction_type_ck";
--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_type_ck"
	CHECK (type IN ('buy', 'sell', 'deposit', 'withdraw', 'interest', 'dividend',
	'rental_income', 'revaluation', 'fee', 'other', 'escrow'));
