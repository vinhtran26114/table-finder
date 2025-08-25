-- comment referencing tbl_inbound_usage_trans
SELECT *
FROM tbl_inbound_usage_trans ui
JOIN other_table ot ON ot.id = ui.id;

INSERT INTO tbl_inbound_usage_trans(col1) VALUES (1);
