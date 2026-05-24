function authenticate(username, password) {

    return users.some(user =>
        user.username === username &&
        user.password === password
    );

}