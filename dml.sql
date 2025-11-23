INSERT INTO quickstock.`user` (id,start_date,first_name,last_name,is_active,is_blocked,end_date) VALUES
	 ('MATR0001','2025-11-12 07:51:35.416000','Alberto','Gelmi',1,0,NULL),
	 ('MATR0002','2025-11-12 07:52:14.197000','Luca','Rossi',1,0,NULL),
	 ('MATR0003','2025-11-12 07:52:54.806000','Matteo','Bianchi',1,0,NULL);

INSERT INTO quickstock.user_credential (user_id,start_date,password_hash,is_active,end_date) VALUES
	 ('MATR0001','2025-11-12 07:51:35.476000','$2b$12$EsP0/6IUD3b0emAeabX1mOAPoao.pMSo5aw6kT8WZn/sfFt614tgO',0,'2025-11-12 07:51:55.955000'),
	 ('MATR0001','2025-11-12 07:51:55.952000','$2b$12$pl6oeEPu4YddRl2EFVjf0.Vk1P.WRwbhB45rwfCpjuwnRikAB8d5y',1,'2026-02-12 07:51:55.952000'),
	 ('MATR0002','2025-11-12 07:52:14.210000','$2b$12$fk1SMbG1yp5Fr34e8KwLX.z1uQ5xKokSUi4BWN9wlHfsxjZ5/LHDu',0,'2025-11-12 07:52:37.788000'),
	 ('MATR0002','2025-11-12 07:52:37.785000','$2b$12$rkwQCNS74wxrQWBJNqeAJuw1w1ey0rBWxUXeA0StZRg9VEEHQXQsy',1,'2026-02-12 07:52:37.785000'),
	 ('MATR0003','2025-11-12 07:52:54.815000','$2b$12$x21o3ZpBd.jgIFJuFt.q.eqGlbACWlr5a4FbDt.DTlH9XxmdX9BiG',0,'2025-11-12 07:53:10.050000'),
	 ('MATR0003','2025-11-12 07:53:10.047000','$2b$12$JHDlFWo9TO/tiDmbepgknO319zVSGiMWJS1TwszbY.FwUVBdftvUq',1,'2026-02-12 07:53:10.047000');

INSERT INTO quickstock.customer (start_date,first_name,last_name,email,is_active,is_blocked,end_date) VALUES
	 ('2025-11-12 07:54:57.269000','Marta','Verdi','marta.verdi@gmail.com',1,0,NULL),
	 ('2025-11-12 07:56:20.913000','Marco','Bianchi','marco.bianchi@gmail.com',1,0,NULL),
	 ('2025-11-12 07:57:20.465000','Matteo','Rossi','matteo.rossi@gmail.com',1,0,NULL);

INSERT INTO quickstock.customer_credential (customer_id,start_date,password_hash,is_active,end_date) VALUES
	 (1,'2025-11-12 07:54:57.279000','$2b$12$nUcnbmTSkfhYXeAdCbsECe2lahmGDeqRXLqwd.rziQSw7wq36yNXa',0,'2025-11-12 07:55:53.191000'),
	 (1,'2025-11-12 07:55:53.188000','$2b$12$K9cvW168EIIhnkqdsxB37ua2C8/FK.N/2Llll.Zfkcxr6eEHaJdYq',1,'2026-02-12 07:55:53.188000'),
	 (2,'2025-11-12 07:56:20.920000','$2b$12$LISquqS/4P15SXXFdul0oOvaZQFqSL.ou3Ejj4vdE7bUlxgpFy.be',0,'2025-11-12 07:56:40.837000'),
	 (2,'2025-11-12 07:56:40.834000','$2b$12$CvQydP2GeqM1RHn.E80OtOe61lo2CLlmvNEjwh4GQLCkix6hLYTOm',1,'2026-02-12 07:56:40.834000'),
	 (3,'2025-11-12 07:57:20.472000','$2b$12$a6VmeKI4SoXv502Ke/3BgOIUSuPgcSZpcuIIsY8Or/53ZMVMQzHxu',0,'2025-11-12 07:57:47.379000'),
	 (3,'2025-11-12 07:57:47.377000','$2b$12$MjBEApHN8VkM.eSu/c3HTOVlSSozW2Gg3sUblV4cjrTvzWAgWQ2Tm',1,'2026-02-12 07:57:47.377000');

INSERT INTO quickstock.product_master (product_code,created_at,created_by) VALUES
	 ('PRODOTTO01','2025-11-12 08:02:10.894000','MATR0001'),
	 ('PRODOTTO02','2025-11-12 08:02:47.964000','MATR0001'),
	 ('PRODOTTO03','2025-11-12 08:03:28.352000','MATR0001'),
	 ('PRODOTTO04','2025-11-12 08:03:59.628000','MATR0001'),
	 ('PRODOTTO05','2025-11-12 08:04:46.881000','MATR0001'),
	 ('PRODOTTO06','2025-11-12 08:05:21.131000','MATR0001'),
	 ('PRODOTTO07','2025-11-12 08:06:01.715000','MATR0001');

INSERT INTO quickstock.product_version (product_master_id,name,description,price,created_by,start_date,updated_by,last_update,is_active,deleted_by,end_date) VALUES
	 (1,'Luce Serena LED','Lampada da tavolo con diffusore in vetro satinato e base in metallo nero opaco, ideale per un’illuminazione d’atmosfera in soggiorno o camera da letto.',49.50,'MATR0001','2025-11-12 08:02:10.902000','MATR0001','2025-11-12 08:02:10.902000',1,NULL,NULL),
	 (2,'Tela Natura Cornice XXL','Cornice da parete extra large (80×120 cm) in legno riciclato, finitura bianco decapato, perfetta per valorizzare stampe o fotografie speciali.',129.00,'MATR0001','2025-11-12 08:02:47.973000','MATR0001','2025-11-12 08:02:47.973000',1,NULL,NULL),
	 (3,'Vaso Elegance Ceramica','Vaso alto 45 cm in ceramica smaltata color grafite, design minimalista, adatto sia come oggetto decorativo che contenitore per fiori secchi.',79.00,'MATR0001','2025-11-12 08:03:28.357000','MATR0001','2025-11-12 08:03:28.357000',1,NULL,NULL),
	 (4,'Cesto Multiuso Intreccio','Cesto da 40×30 cm intrecciato a mano in fibra naturale, manici in cuoio, utile come contenitore per riviste, plaid o giochi, perfetto per l’ingresso o il living.',39.99,'MATR0001','2025-11-12 08:03:59.634000','MATR0001','2025-11-12 08:03:59.634000',1,NULL,NULL),
	 (5,'Diffusore Aromi Premium','Diffusore a bastoncini con fragranza legno-ambra, bottiglia in vetro fumé da 500 ml e bastoncini inclusi; così da dare un tocco olfattivo raffinato agli ambienti.',46.20,'MATR0001','2025-11-12 08:04:46.888000','MATR0001','2025-11-12 08:04:46.888000',1,NULL,NULL),
	 (6,'Set 2 Cuscini Comfort + Zip','Coppia di cuscini 50×50 cm in lino lavato (colore naturale) con interno morbido in fibra anallergica e fodera removibile tramite zip.',35.90,'MATR0001','2025-11-12 08:05:21.137000','MATR0001','2025-11-12 08:05:21.137000',1,NULL,NULL),
	 (7,'Specchio Forma Libera Large','Specchio da parete senza cornice, forma organica (irregolare), dimensioni circa 90×70 cm, ideale per creare un punto luce nel corridoio o come elemento decorativo in camera',99.99,'MATR0001','2025-11-12 08:06:01.720000','MATR0001','2025-11-12 08:06:01.720000',1,NULL,NULL);

INSERT INTO quickstock.inventory_quantity (product_master_id,available_quantity,reserved_quantity,safety_stock,updated_by_user,updated_by_order,last_update) VALUES
	 (1,10,0,1,'MATR0001',NULL,'2025-11-12 08:02:10.902000'),
	 (2,10,0,1,'MATR0001',NULL,'2025-11-12 08:02:47.973000'),
	 (3,10,0,1,'MATR0001',NULL,'2025-11-12 08:03:28.357000'),
	 (4,10,0,1,'MATR0001',NULL,'2025-11-12 08:03:59.634000'),
	 (5,10,0,1,'MATR0001',NULL,'2025-11-12 08:04:46.888000'),
	 (6,10,0,1,'MATR0001',NULL,'2025-11-12 08:05:21.137000'),
	 (7,10,0,1,'MATR0001',NULL,'2025-11-12 08:06:01.720000');
