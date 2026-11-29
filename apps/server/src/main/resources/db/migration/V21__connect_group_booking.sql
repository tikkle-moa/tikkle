-- 기존 코드와 이미 배정한 코드를 확인하면서 한 행씩 교체한다.
DELIMITER $$
CREATE PROCEDURE migrate_group_invite_codes()
BEGIN
    DECLARE group_id_value BIGINT;
    DECLARE random_bytes_value BINARY(8);
    DECLARE candidate VARCHAR(8);
    DECLARE finished BOOLEAN DEFAULT FALSE;
    DECLARE legacy_groups CURSOR FOR
        SELECT id FROM `groups` WHERE CHAR_LENGTH(invite_code) <> 8 ORDER BY id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = TRUE;

    OPEN legacy_groups;
    migrate_codes: LOOP
        FETCH legacy_groups INTO group_id_value;
        IF finished THEN
            LEAVE migrate_codes;
        END IF;

        generate_code: LOOP
            SET random_bytes_value = RANDOM_BYTES(8);
            SET candidate = CONCAT(
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 1, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 2, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 3, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 4, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 5, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 6, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 7, 1)), 32), 1),
                SUBSTRING('abcdefghjklmnpqrstuvwxyz23456789', 1 + MOD(ORD(SUBSTRING(random_bytes_value, 8, 1)), 32), 1)
            );
            IF NOT EXISTS (SELECT 1 FROM `groups` WHERE invite_code = candidate) THEN
                LEAVE generate_code;
            END IF;
        END LOOP;
        UPDATE `groups` SET invite_code = candidate WHERE id = group_id_value;
    END LOOP;
    CLOSE legacy_groups;
END$$
DELIMITER ;

CALL migrate_group_invite_codes();
DROP PROCEDURE migrate_group_invite_codes;

ALTER TABLE `groups`
    MODIFY COLUMN invite_code VARCHAR(8) NOT NULL;

-- 결제 시작 당시 그룹원 정보를 예매와 함께 보관한다.
CREATE TABLE reservation_group_members (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    reservation_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    nickname VARCHAR(50) NOT NULL,
    profile_image_url VARCHAR(500) NULL,
    CONSTRAINT uq_reservation_group_member UNIQUE (reservation_id, user_id),
    CONSTRAINT fk_reservation_group_member_reservation
        FOREIGN KEY (reservation_id) REFERENCES reservations (id)
);
